-- ---------------------------------------------------------------------------
-- Counters and review (run once in the Supabase SQL editor, after
-- watch-table-schema.sql and cbt.sql; before or after series.sql)
--
-- Small tables that are kept in step as attempts come in, so that no page
-- has to read every attempt again to answer a question it is asked a
-- thousand times a day:
--
--  1. A paper's marks, counted: how many candidates stand on each mark.
--     A rank, a mean and a T-score are read off some forty rows instead
--     of every attempt of the paper, at every submit.
--  2. Each day's attempts and the students who sat, for the panel's Home.
--  3. A CBT test's answers, counted per question and option: "62% got
--     this right" under a solution, and the panel's review of a test.
--  4. Housekeeping: Full Mock sittings left open for more than a day are
--     closed as abandoned, and one light job says that it ran.
--  5. Putting a wrong answer right: a paper's or a test's attempts are
--     marked again a stretch at a time, and the questions students flagged
--     are counted per question.
--
-- The portal works without this file exactly as before: every page asks
-- whether these functions are there and takes the old way when they are
-- not, so the code and this file may land in either order.
--
-- Nobody reads these tables from a browser. The server reads them with
-- its own key, after it has checked who is asking: there are no policies.
--
-- Safe to run again: nothing here drops a table or a row. Run it at a
-- quiet hour: it takes a full lock, for a moment each, on watch_attempts,
-- cbt_attempts, mock_sittings and cbt_questions, and on this file's own
-- tables, and sets no lock timeout, so a student starting or
-- handing in a test waits while it runs.
-- ---------------------------------------------------------------------------

/* The column of series.sql this file leans on, for a database that has not run it. */
alter table public.cbt_questions add column if not exists topic text not null default '';

/* What the portal asks to know which of these functions it may call. */
create or replace function public.review_version()
returns integer
language sql
immutable
as $$ select 1 $$;

-- A few dated notes the portal keeps about itself: when this file first
-- ran, when the light job last ran and what it did.
create table if not exists public.portal_state (
  key    text primary key,
  at     timestamptz not null default now(),
  value  jsonb not null default '{}'::jsonb
);
alter table public.portal_state enable row level security;
revoke all on public.portal_state from public, anon, authenticated;

/* From this moment every new attempt is counted. The day's figures on Home are the ledger's own only for days after it. */
insert into public.portal_state (key) values ('installed') on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- 1. A paper's marks, counted
--
-- watch_marks holds, for each paper and each length of paper, how many
-- candidates stand on each mark: one mark per candidate, their latest,
-- exactly as watch_cohort() counts them. watch_marks_state says whether
-- a paper's rows can be trusted (built, and nothing changed under them
-- since), and how many attempts and students the paper has.
--
-- A new attempt is not counted where it is written. Its id goes on a
-- queue, in the same transaction and with no lock at all, so writing an
-- attempt never waits on a counter. The queue is folded into the counts
-- by whoever next asks for the paper's figures, one at a time per paper.
-- An attempt deleted or changed marks its paper as needing a recount,
-- which the next asker does.
-- ---------------------------------------------------------------------------
create table if not exists public.watch_marks (
  paper_id  uuid not null references public.watch_papers on delete cascade,
  /* The length of the paper the mark is out of: a paper whose questions were replaced keeps both. */
  total     integer not null,
  marks     integer not null,
  /* True for attempts that belong to no account (a student since removed): each is a candidate of its own, and watch_cohort() leaves them out when nobody in particular asks. */
  anon      boolean not null default false,
  /* Candidates whose latest attempt of this length scored this mark. */
  n         integer not null default 0 check (n >= 0),
  primary key (paper_id, total, marks, anon)
);

create table if not exists public.watch_marks_state (
  paper_id    uuid primary key references public.watch_papers on delete cascade,
  /* When the paper was last counted from its attempts; empty until it has been. */
  built_at    timestamptz,
  /* An attempt was deleted or changed since: count the paper again before trusting its rows. */
  dirty       boolean not null default true,
  /* Goes up at every such change, so a count that was running meanwhile knows it is already stale. */
  touched     bigint not null default 0,
  /* Every attempt of the paper, and the signed-in students who made them. */
  attempts    bigint not null default 0,
  students    bigint not null default 0,
  /* The last time the rows were compared with a full count, and how many times they were found to differ. */
  checked_at  timestamptz,
  differed    integer not null default 0,
  last_error  text
);

create table if not exists public.watch_marks_queue (
  attempt_id  uuid primary key,
  paper_id    uuid not null,
  queued_at   timestamptz not null default now()
);
create index if not exists watch_marks_queue_paper_idx on public.watch_marks_queue (paper_id);

-- 2. Each day's attempts, per paper, and the students who sat that day.
-- Days are India's. Filled as the queue is folded, so they hold every
-- attempt written since this file first ran.
create table if not exists public.watch_daily (
  day       date not null,
  paper_id  uuid not null references public.watch_papers on delete cascade,
  attempts  integer not null default 0,
  primary key (day, paper_id)
);
/* A row per paper, so that two papers being folded at once never write the same row. */
create table if not exists public.watch_day_users (
  day       date not null,
  paper_id  uuid not null references public.watch_papers on delete cascade,
  user_id   uuid not null,
  primary key (day, paper_id, user_id)
);

alter table public.watch_marks enable row level security;
alter table public.watch_marks_state enable row level security;
alter table public.watch_marks_queue enable row level security;
alter table public.watch_daily enable row level security;
alter table public.watch_day_users enable row level security;
revoke all on public.watch_marks, public.watch_marks_state, public.watch_marks_queue, public.watch_daily, public.watch_day_users from public, anon, authenticated;

-- A new attempt: its id goes on the queue. Nothing else happens here, and
-- nothing here can stop the attempt being written.
create or replace function public.watch_marks_enqueue()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    insert into public.watch_marks_queue (attempt_id, paper_id) values (new.id, new.paper_id)
    on conflict (attempt_id) do nothing;
  exception when others then
    null;
  end;
  return null;
end;
$$;

-- Attempts deleted, or attempts whose marks, length, paper, owner or time
-- changed: their papers' counts are no longer right. Said on each paper's
-- row, once a statement however many attempts it touched; the next asker
-- counts the paper again. A paper that is itself being deleted is passed
-- over: its counts go with it.
create or replace function public.watch_marks_touch_deleted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    insert into public.watch_marks_state as s (paper_id, dirty, touched)
    select x.paper_id, true, 1
      from (select distinct g.paper_id from gone g) x
     where exists (select 1 from public.watch_papers p where p.id = x.paper_id)
     order by x.paper_id
    on conflict (paper_id) do update set dirty = true, touched = s.touched + 1;
  exception when others then
    null;
  end;
  return null;
end;
$$;

create or replace function public.watch_marks_touch_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    insert into public.watch_marks_state as s (paper_id, dirty, touched)
    select x.paper_id, true, 1
      from (
        select o.paper_id from was o join now_is n on n.id = o.id
         where (o.paper_id, o.user_id, o.marks, o.total, o.submitted_at)
               is distinct from (n.paper_id, n.user_id, n.marks, n.total, n.submitted_at)
        union
        select n.paper_id from was o join now_is n on n.id = o.id
         where o.paper_id is distinct from n.paper_id
      ) x
     where exists (select 1 from public.watch_papers p where p.id = x.paper_id)
     order by x.paper_id
    on conflict (paper_id) do update set dirty = true, touched = s.touched + 1;
    -- An attempt moved to another paper while it waits on the queue waits there for its new paper.
    update public.watch_marks_queue q set paper_id = n.paper_id
      from was o join now_is n on n.id = o.id
     where q.attempt_id = n.id and o.paper_id is distinct from n.paper_id;
  exception when others then
    null;
  end;
  return null;
end;
$$;

drop trigger if exists watch_attempts_counted on public.watch_attempts;
create trigger watch_attempts_counted
  after insert on public.watch_attempts
  for each row execute function public.watch_marks_enqueue();

drop trigger if exists watch_attempts_uncounted on public.watch_attempts;
create trigger watch_attempts_uncounted
  after delete on public.watch_attempts
  referencing old table as gone
  for each statement execute function public.watch_marks_touch_deleted();

drop trigger if exists watch_attempts_recounted on public.watch_attempts;
create trigger watch_attempts_recounted
  after update on public.watch_attempts
  referencing old table as was new table as now_is
  for each statement execute function public.watch_marks_touch_changed();

-- Counts a paper from its attempts: every row of watch_marks for it is
-- replaced. One at a time per paper: a call that finds another at work on
-- the paper waits for it up to p_wait_ms, then hands back -1. The
-- attempts are read in a single statement together with the queue's rows
-- for the paper, so an attempt is in the count or still on the queue,
-- never both and never neither. Hands back how many attempts the paper has.
create or replace function public.watch_marks_build(p_paper uuid, p_force boolean default false, p_wait_ms integer default 2000)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_until timestamptz := clock_timestamp() + make_interval(secs => greatest(coalesce(p_wait_ms, 0), 0) / 1000.0);
  v_touched bigint;
  v_dirty boolean;
  v_rows jsonb;
  v_attempts bigint;
  v_students bigint;
begin
  loop
    exit when pg_try_advisory_xact_lock(74102, hashtext(p_paper::text));
    if clock_timestamp() >= v_until then return -1; end if;
    perform pg_sleep(0.04);
  end loop;
  if not exists (select 1 from public.watch_papers p where p.id = p_paper) then return 0; end if;

  insert into public.watch_marks_state (paper_id, dirty) values (p_paper, true) on conflict (paper_id) do nothing;
  select s.touched, s.dirty, s.attempts into v_touched, v_dirty, v_attempts from public.watch_marks_state s where s.paper_id = p_paper;
  -- Two callers found it uncounted at the same moment: the second finds the first's work done.
  if not p_force and not v_dirty then return v_attempts; end if;

  with taken as (
    delete from public.watch_marks_queue q where q.paper_id = p_paper returning q.attempt_id
  ),
  fresh as (
    select a.user_id, (a.submitted_at at time zone 'Asia/Kolkata')::date as day
      from taken t join public.watch_attempts a on a.id = t.attempt_id
     where a.paper_id = p_paper
  ),
  days as (
    insert into public.watch_daily as d (day, paper_id, attempts)
    select f.day, p_paper, count(*)::integer from fresh f group by f.day
    on conflict (day, paper_id) do update set attempts = d.attempts + excluded.attempts
  ),
  seen as (
    insert into public.watch_day_users (day, paper_id, user_id)
    select distinct f.day, p_paper, f.user_id from fresh f where f.user_id is not null
    on conflict (day, paper_id, user_id) do nothing
  ),
  every as (
    select coalesce(a.user_id, a.id) as candidate, a.user_id, a.total, a.marks, a.submitted_at, a.id
      from public.watch_attempts a
     where a.paper_id = p_paper
  ),
  latest as (
    select distinct on (e.candidate, e.total) e.total, e.marks, (e.user_id is null) as anon
      from every e
     order by e.candidate, e.total, e.submitted_at desc, e.id desc
  )
  select coalesce((select jsonb_agg(jsonb_build_array(x.total, x.marks, x.anon, x.n))
                     from (select l.total, l.marks, l.anon, count(*)::integer as n from latest l group by l.total, l.marks, l.anon) x), '[]'::jsonb),
         (select count(*) from every),
         (select count(distinct e.user_id) from every e)
    into v_rows, v_attempts, v_students;

  delete from public.watch_marks m where m.paper_id = p_paper;
  insert into public.watch_marks (paper_id, total, marks, anon, n)
  select p_paper, (e ->> 0)::integer, (e ->> 1)::integer, (e ->> 2)::boolean, (e ->> 3)::integer from jsonb_array_elements(v_rows) e;

  -- Stale already when an attempt was deleted or changed while this ran.
  update public.watch_marks_state s
     set built_at = now(), dirty = (s.touched <> v_touched), attempts = v_attempts, students = v_students, last_error = null
   where s.paper_id = p_paper;
  return v_attempts;
end;
$$;

-- Folds the queue's rows of one paper into its counts. One at a time per
-- paper, and never waits: when another call is folding the same paper
-- this one hands back -1 and the figures are a moment behind. A paper
-- that is not counted yet, or needs a recount, keeps its rows queued.
-- Hands back how many attempts it folded.
create or replace function public.watch_marks_fold(p_paper uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_n integer;
  v_down integer;
  v_done integer;
begin
  if not pg_try_advisory_xact_lock(74102, hashtext(p_paper::text)) then return -1; end if;
  if not exists (select 1 from public.watch_marks_queue q where q.paper_id = p_paper) then return 0; end if;
  if not exists (select 1 from public.watch_marks_state s where s.paper_id = p_paper and not s.dirty) then return 0; end if;

  -- One statement, so every part of it reads the same moment: the queue
  -- as it stood (its rows of this paper are the batch), and the attempts.
  with taken as (
    delete from public.watch_marks_queue q where q.paper_id = p_paper returning q.attempt_id
  ),
  fresh as (
    select a.id, coalesce(a.user_id, a.id) as candidate, a.user_id, (a.user_id is null) as anon, a.total, a.marks, a.submitted_at
      from taken t join public.watch_attempts a on a.id = t.attempt_id
     where a.paper_id = p_paper
  ),
  who as (
    select distinct f.candidate, f.total, f.anon from fresh f
  ),
  -- What the counts hold for each of these candidates now: their latest attempt already folded.
  was as (
    select w.candidate, w.total, w.anon, o.marks, o.submitted_at, o.id
      from who w
     cross join lateral (
       select a.marks, a.submitted_at, a.id
         from public.watch_attempts a
        where a.paper_id = p_paper and coalesce(a.user_id, a.id) = w.candidate and a.total = w.total
          and not exists (select 1 from public.watch_marks_queue q where q.attempt_id = a.id)
        order by a.submitted_at desc, a.id desc
        limit 1
     ) o
  ),
  -- What they should hold once the batch is in: that one or one of the batch, whichever is later.
  now_is as (
    select distinct on (u.candidate, u.total) u.candidate, u.total, u.anon, u.marks
      from (select f.candidate, f.total, f.anon, f.marks, f.submitted_at, f.id from fresh f
            union all
            select w.candidate, w.total, w.anon, w.marks, w.submitted_at, w.id from was w) u
     order by u.candidate, u.total, u.submitted_at desc, u.id desc
  ),
  change as (
    select x.total, x.marks, x.anon, sum(x.d)::integer as d
      from (select n.total, n.marks, n.anon, 1 as d from now_is n
            union all
            select w.total, w.marks, w.anon, -1 from was w) x
     group by x.total, x.marks, x.anon
    having sum(x.d) <> 0
  ),
  -- A count that goes up may be a new row; one that goes down must be there already.
  up as (
    insert into public.watch_marks as m (paper_id, total, marks, anon, n)
    select p_paper, c.total, c.marks, c.anon, c.d from change c where c.d > 0
    on conflict (paper_id, total, marks, anon) do update set n = m.n + excluded.n
  ),
  down as (
    update public.watch_marks m set n = m.n + c.d
      from change c
     where c.d < 0 and m.paper_id = p_paper and m.total = c.total and m.marks = c.marks and m.anon = c.anon
    returning 1
  ),
  -- Signed-in students of the batch who had no attempt of this paper folded before.
  newcomers as (
    select count(*) as n
      from (select distinct f.user_id from fresh f where f.user_id is not null) u
     where not exists (
       select 1 from public.watch_attempts a
        where a.user_id = u.user_id and a.paper_id = p_paper
          and not exists (select 1 from public.watch_marks_queue q where q.attempt_id = a.id)
     )
  ),
  told as (
    update public.watch_marks_state s
       set attempts = s.attempts + (select count(*) from fresh), students = s.students + (select n.n from newcomers n)
     where s.paper_id = p_paper
  ),
  days as (
    insert into public.watch_daily as d (day, paper_id, attempts)
    select (f.submitted_at at time zone 'Asia/Kolkata')::date, p_paper, count(*)::integer from fresh f group by 1
    on conflict (day, paper_id) do update set attempts = d.attempts + excluded.attempts
  ),
  seen as (
    insert into public.watch_day_users (day, paper_id, user_id)
    select distinct (f.submitted_at at time zone 'Asia/Kolkata')::date, p_paper, f.user_id from fresh f where f.user_id is not null
    on conflict (day, paper_id, user_id) do nothing
  )
  select (select count(*) from fresh), (select count(*) from change c where c.d < 0), (select count(*) from down)
    into v_n, v_down, v_done;

  -- A mark to take one off that is not there: the counts were already wrong.
  if v_down <> v_done then raise exception 'the counts of paper % are out of step with its attempts', p_paper; end if;
  return v_n;
end;
$$;

-- watch_cohort(), answered from the counts: the same six figures, for the
-- same question. The paper is counted first when it has not been, and
-- what waits on its queue is folded in. Anything going wrong here is not
-- the candidate's problem: the answer then comes from watch_cohort()
-- itself, and the paper is marked for a recount.
create or replace function public.watch_cohort_fast(
  p_paper uuid,
  p_total integer,
  p_user uuid,
  p_marks integer
)
returns table (
  others_n      integer,
  others_sum    bigint,
  others_sumsq  bigint,
  others_better integer,
  others_worse  integer,
  own_latest    integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ready boolean;
  v_slow boolean := false;
  v_failed text;
  v_dirty boolean;
  v_n bigint;
  v_sum bigint;
  v_sq bigint;
  v_better bigint;
  v_worse bigint;
  v_own integer;
  v_held integer;
begin
  begin
    select not s.dirty into v_ready from public.watch_marks_state s where s.paper_id = p_paper;
    if v_ready is true then
      perform public.watch_marks_fold(p_paper);
    elsif public.watch_marks_build(p_paper) < 0 then
      -- Another call has been counting this paper for a while: not worth waiting for.
      v_slow := true;
    end if;

    if not v_slow then
      -- One statement, so every part reads the same moment: whether the
      -- counts can still be trusted, the candidate's own latest attempt,
      -- the one of theirs the counts hold (their latest already folded),
      -- and the counts.
      with mine as (
        select a.marks,
               exists (select 1 from public.watch_marks_queue q where q.attempt_id = a.id) as waiting,
               row_number() over (order by a.submitted_at desc, a.id desc) as rn
          from public.watch_attempts a
         where p_user is not null and a.paper_id = p_paper and coalesce(a.user_id, a.id) = p_user
           and a.user_id = p_user and a.total = p_total
      ),
      h as (
        select coalesce(sum(m.n), 0) as n,
               coalesce(sum(m.n::bigint * m.marks), 0) as s,
               coalesce(sum(m.n::bigint * m.marks * m.marks), 0) as sq,
               coalesce(sum(m.n) filter (where m.marks > p_marks), 0) as better,
               coalesce(sum(m.n) filter (where m.marks < p_marks), 0) as worse
          from public.watch_marks m
         where m.paper_id = p_paper and m.total = p_total
           -- Asked by nobody in particular, watch_cohort() counts only attempts that belong to an account.
           and (p_user is not null or not m.anon)
      )
      select h.n, h.s, h.sq, h.better, h.worse,
             (select m.marks from mine m where m.rn = 1),
             (select m.marks from mine m where not m.waiting order by m.rn limit 1),
             (select s.dirty from public.watch_marks_state s where s.paper_id = p_paper)
        into v_n, v_sum, v_sq, v_better, v_worse, v_own, v_held, v_dirty
        from h;

      if v_dirty is distinct from false then
        -- An attempt was deleted or changed a moment ago: the counts are about to be made again.
        v_slow := true;
      else
        if v_held is not null then
          v_n := v_n - 1;
          v_sum := v_sum - v_held;
          v_sq := v_sq - v_held::bigint * v_held;
          if v_held > p_marks then v_better := v_better - 1; elsif v_held < p_marks then v_worse := v_worse - 1; end if;
        end if;
        if v_n < 0 or v_sum < 0 or v_sq < 0 or v_better < 0 or v_worse < 0 then
          raise exception 'the counts of paper % are out of step with its attempts', p_paper;
        end if;
      end if;
    end if;
  exception when others then
    v_failed := left(sqlerrm, 300);
  end;

  if v_failed is not null then
    begin
      insert into public.watch_marks_state as s (paper_id, dirty, touched, last_error) values (p_paper, true, 1, v_failed)
      on conflict (paper_id) do update set dirty = true, touched = s.touched + 1, last_error = v_failed;
    exception when others then
      null;
    end;
  end if;
  if v_slow or v_failed is not null then
    return query select c.others_n, c.others_sum, c.others_sumsq, c.others_better, c.others_worse, c.own_latest
                   from public.watch_cohort(p_paper, p_total, p_user, p_marks) c;
    return;
  end if;

  return query select v_n::integer, v_sum, v_sq, v_better::integer, v_worse::integer, v_own;
end;
$$;

-- Every counted paper's cohort (how many candidates, their mean and
-- spread, per length of paper) and each paper's attempts and students,
-- for the dashboard and the Results page. One JSON value rather than
-- rows: the API cuts a row set at a thousand without saying so, and never
-- a single value.
--   { "papers": { "<paper id>": [attempts, students], ... },
--     "cohorts": [ [paper id, total, n, mean, sd], ... ] }
-- Only papers whose counts can be trusted are in it; the portal asks the
-- old way about the rest. With p_fold, what waits on the queue is folded
-- in first; without, the answer is at most one run of the light job old.
create or replace function public.watch_marks_cohorts(p_fold boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
begin
  if p_fold then
    for r in select q.paper_id from public.watch_marks_queue q group by q.paper_id limit 100 loop
      begin
        perform public.watch_marks_fold(r.paper_id);
      exception when others then
        null;
      end;
    end loop;
  end if;

  return jsonb_build_object(
    'papers', coalesce((select jsonb_object_agg(s.paper_id, jsonb_build_array(s.attempts, s.students))
                          from public.watch_marks_state s where not s.dirty), '{}'::jsonb),
    -- The mean and the spread from the sums, the way the result page works them out.
    'cohorts', coalesce((
      select jsonb_agg(jsonb_build_array(x.paper_id, x.total, x.n, x.s / x.n, sqrt(greatest(0, x.sq / x.n - (x.s / x.n) * (x.s / x.n)))))
        from (
          select m.paper_id, m.total, sum(m.n)::integer as n,
                 sum(m.n::bigint * m.marks)::double precision as s,
                 sum(m.n::bigint * m.marks * m.marks)::double precision as sq
            from public.watch_marks m
            join public.watch_marks_state s on s.paper_id = m.paper_id and not s.dirty
           group by m.paper_id, m.total
          having sum(m.n) > 0
        ) x), '[]'::jsonb)
  );
end;
$$;

-- watch_cohorts(), answered from the counts, for a Full Mock's scorecard:
-- the papers named are brought up to date first (counted when they have
-- not been, what waits folded in). A paper whose counts cannot be trusted
-- at that moment is answered by watch_cohorts() itself.
--
-- One difference from watch_cohorts(), and only for a paper whose number
-- of questions was changed: a candidate who sat both lengths stays in
-- the cohort of each, as on the result page; watch_cohorts() keeps them
-- in the later one only.
create or replace function public.watch_cohorts_fast(p_papers uuid[])
returns table (paper_id uuid, total integer, n integer, mean double precision, sd double precision)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_paper uuid;
  v_ready boolean;
  v_slow uuid[] := '{}';
begin
  foreach v_paper in array coalesce(p_papers, '{}') loop
    begin
      select not s.dirty into v_ready from public.watch_marks_state s where s.paper_id = v_paper;
      if v_ready is true then
        perform public.watch_marks_fold(v_paper);
      elsif public.watch_marks_build(v_paper) < 0 then
        v_slow := v_slow || v_paper;
      end if;
    exception when others then
      v_slow := v_slow || v_paper;
    end;
  end loop;

  -- One statement: which papers can be trusted, their counts, and the old way for the rest, all of the same moment.
  return query
    with clean as (
      select s.paper_id from public.watch_marks_state s
       where s.paper_id = any (p_papers) and not s.dirty and not (s.paper_id = any (v_slow))
    ),
    sums as (
      select m.paper_id, m.total, sum(m.n)::integer as n,
             sum(m.n::bigint * m.marks)::double precision as s,
             sum(m.n::bigint * m.marks * m.marks)::double precision as sq
        from public.watch_marks m
        join clean c on c.paper_id = m.paper_id
       group by m.paper_id, m.total
      having sum(m.n) > 0
    )
    select x.paper_id, x.total, x.n, x.s / x.n, sqrt(greatest(0, x.sq / x.n - (x.s / x.n) * (x.s / x.n))) from sums x
    union all
    select o.paper_id, o.total, o.n, o.mean, o.sd
      from public.watch_cohorts(array(select p.id from unnest(p_papers) p(id) where p.id not in (select c.paper_id from clean c))) o;
end;
$$;

-- Compares a paper's counts with a full count of its attempts. True when
-- they agree, false when they do not (the paper is then marked for a
-- recount, and the difference is remembered), null when the paper is not
-- counted or changed hands while this looked.
create or replace function public.watch_marks_check(p_paper uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_same boolean;
  v_dirty boolean;
begin
  with folded as (
    select a.id, a.user_id, a.total, a.marks, a.submitted_at
      from public.watch_attempts a
     where a.paper_id = p_paper
       and not exists (select 1 from public.watch_marks_queue q where q.attempt_id = a.id)
  ),
  real as (
    select l.total, l.marks, l.anon, count(*)::integer as n
      from (select distinct on (coalesce(f.user_id, f.id), f.total) f.total, f.marks, (f.user_id is null) as anon
              from folded f
             order by coalesce(f.user_id, f.id), f.total, f.submitted_at desc, f.id desc) l
     group by l.total, l.marks, l.anon
  ),
  held as (
    select m.total, m.marks, m.anon, m.n from public.watch_marks m where m.paper_id = p_paper and m.n > 0
  ),
  st as (
    select s.dirty, s.attempts, s.students from public.watch_marks_state s where s.paper_id = p_paper
  )
  select (select st.dirty from st),
         not exists (select 1 from (select * from held except select * from real) a)
         and not exists (select 1 from (select * from real except select * from held) b)
         and (select st.attempts from st) = (select count(*) from folded)
         and (select st.students from st) = (select count(distinct f.user_id) from folded f)
    into v_dirty, v_same;

  if v_dirty is distinct from false then return null; end if;
  update public.watch_marks_state s
     set checked_at = now(),
         differed = s.differed + (case when v_same then 0 else 1 end),
         dirty = s.dirty or not v_same,
         touched = s.touched + (case when v_same then 0 else 1 end),
         last_error = case when v_same then s.last_error else 'a full count found the counts different' end
   where s.paper_id = p_paper;
  return v_same;
end;
$$;

-- Marks handed back by the portal after an answer was put right: each
-- attempt named gets its new marks. Only attempts of the paper named, and
-- only those whose marks differ. Hands back how many changed. The change
-- marks the paper for a recount through the trigger above.
--   p_rows: [ { "id": "<attempt id>", "marks": 14 }, ... ]
create or replace function public.watch_apply_marks(p_paper uuid, p_rows jsonb)
returns integer
language sql
security definer
set search_path = public
as $$
  with r as (
    select (e ->> 'id')::uuid as id, (e ->> 'marks')::integer as marks
      from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) e
  ),
  done as (
    update public.watch_attempts a set marks = r.marks
      from r
     where a.id = r.id and a.paper_id = p_paper and r.marks is not null and a.marks is distinct from r.marks
    returning 1
  )
  select count(*)::integer from done;
$$;

-- A stretch of a paper's attempts, newest first, starting after the one the
-- last stretch ended on: what marking again walks. Each stretch is found
-- through the index on (paper_id, submitted_at), so the last stretch of a
-- paper with very many attempts costs what the first one does. The first
-- call passes no place.
create or replace function public.watch_attempts_page(p_paper uuid, p_before timestamptz, p_before_id uuid, p_limit integer default 300)
returns table (id uuid, marks integer, total integer, attempted integer, responses jsonb, submitted_at timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 300), 1000));
begin
  if p_before is null or p_before_id is null then
    return query
      select a.id, a.marks, a.total, a.attempted, a.responses, a.submitted_at
        from public.watch_attempts a
       where a.paper_id = p_paper
       order by a.submitted_at desc, a.id desc
       limit v_limit;
  else
    return query
      select a.id, a.marks, a.total, a.attempted, a.responses, a.submitted_at
        from public.watch_attempts a
       where a.paper_id = p_paper and (a.submitted_at, a.id) < (p_before, p_before_id)
       order by a.submitted_at desc, a.id desc
       limit v_limit;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. A CBT test's answers, counted per question and option
--
-- Only ranked attempts are counted (a student's first, handed in on
-- time), so a figure is "of the students who sat the test", each once.
-- Counted in batches by whoever asks for the figures, never where an
-- attempt is handed in; an attempt deleted is taken out again.
-- ---------------------------------------------------------------------------
alter table public.cbt_attempts add column if not exists counted boolean not null default false;
create index if not exists cbt_attempts_uncounted_idx on public.cbt_attempts (test_id) where ranked and not counted;
/* Walking a test's attempts in a fixed order, a batch at a time: marking them again, counting them in the panel. */
create index if not exists cbt_attempts_test_idx on public.cbt_attempts (test_id, id);

create table if not exists public.cbt_question_stats (
  test_id      uuid not null references public.cbt_tests on delete cascade,
  question_id  uuid not null,
  /* Ranked attempts that chose option A, B, C, D. */
  a            integer not null default 0,
  b            integer not null default 0,
  c            integer not null default 0,
  d            integer not null default 0,
  primary key (test_id, question_id)
);
create table if not exists public.cbt_stats_state (
  test_id    uuid primary key references public.cbt_tests on delete cascade,
  /* Ranked attempts counted so far. */
  attempts   integer not null default 0,
  folded_at  timestamptz not null default now()
);
alter table public.cbt_question_stats enable row level security;
alter table public.cbt_stats_state enable row level security;
revoke all on public.cbt_question_stats, public.cbt_stats_state from public, anon, authenticated;

-- Counts a batch of a test's ranked attempts not counted yet. One at a
-- time per test, and never waits: -1 when another call is at it. Hands
-- back how many attempts it counted.
create or replace function public.cbt_stats_fold(p_test uuid, p_limit integer default 2000)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_n integer;
begin
  if not pg_try_advisory_xact_lock(74103, hashtext(p_test::text)) then return -1; end if;

  with batch as (
    select c.id, c.answers
      from public.cbt_attempts c
     where c.test_id = p_test and c.ranked and not c.counted
     order by c.id
     limit greatest(1, least(coalesce(p_limit, 2000), 20000))
       for update skip locked
  ),
  marked as (
    update public.cbt_attempts c set counted = true from batch b where c.id = b.id returning 1
  ),
  picks as (
    select e.key::uuid as question_id,
           (count(*) filter (where e.value = '0'))::integer as a,
           (count(*) filter (where e.value = '1'))::integer as b,
           (count(*) filter (where e.value = '2'))::integer as c,
           (count(*) filter (where e.value = '3'))::integer as d
      from batch b
     cross join lateral jsonb_each_text(case when jsonb_typeof(b.answers) = 'object' then b.answers else '{}'::jsonb end) e
     where e.key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and e.value in ('0', '1', '2', '3')
     group by 1
  ),
  put as (
    insert into public.cbt_question_stats as s (test_id, question_id, a, b, c, d)
    select p_test, p.question_id, p.a, p.b, p.c, p.d from picks p order by p.question_id
    on conflict (test_id, question_id) do update set a = s.a + excluded.a, b = s.b + excluded.b, c = s.c + excluded.c, d = s.d + excluded.d
  )
  select count(*)::integer into v_n from marked;

  if v_n > 0 then
    insert into public.cbt_stats_state as t (test_id, attempts, folded_at) values (p_test, v_n, now())
    on conflict (test_id) do update set attempts = t.attempts + excluded.attempts, folded_at = now();
  end if;
  return v_n;
end;
$$;

-- A counted attempt deleted (its student was removed): its answers are
-- taken out of the counts again.
create or replace function public.cbt_stats_forget()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    update public.cbt_question_stats s
       set a = greatest(0, s.a - p.a), b = greatest(0, s.b - p.b), c = greatest(0, s.c - p.c), d = greatest(0, s.d - p.d)
      from (
        select e.key::uuid as question_id,
               (count(*) filter (where e.value = '0'))::integer as a,
               (count(*) filter (where e.value = '1'))::integer as b,
               (count(*) filter (where e.value = '2'))::integer as c,
               (count(*) filter (where e.value = '3'))::integer as d
          from jsonb_each_text(case when jsonb_typeof(old.answers) = 'object' then old.answers else '{}'::jsonb end) e
         where e.key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and e.value in ('0', '1', '2', '3')
         group by 1
      ) p
     where s.test_id = old.test_id and s.question_id = p.question_id;
    update public.cbt_stats_state t set attempts = greatest(0, t.attempts - 1) where t.test_id = old.test_id;
  exception when others then
    null;
  end;
  return null;
end;
$$;

drop trigger if exists cbt_attempts_forgotten on public.cbt_attempts;
create trigger cbt_attempts_forgotten
  after delete on public.cbt_attempts
  for each row
  when (old.ranked and old.counted)
  execute function public.cbt_stats_forget();

-- A test's counts, after counting what waits (a batch, or none when
-- p_limit is 0):
--   { "attempts": ranked attempts counted, "waiting": ranked attempts still to count,
--     "rows": { "<question id>": [a, b, c, d], ... } }
create or replace function public.cbt_question_counts(p_test uuid, p_limit integer default 2000)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(p_limit, 0) > 0 then
    begin
      perform public.cbt_stats_fold(p_test, p_limit);
    exception when others then
      null;
    end;
  end if;
  return jsonb_build_object(
    'attempts', coalesce((select t.attempts from public.cbt_stats_state t where t.test_id = p_test), 0),
    'waiting', (select count(*) from public.cbt_attempts c where c.test_id = p_test and c.ranked and not c.counted),
    'rows', coalesce((select jsonb_object_agg(s.question_id, jsonb_build_array(s.a, s.b, s.c, s.d))
                        from public.cbt_question_stats s where s.test_id = p_test), '{}'::jsonb)
  );
end;
$$;

-- Starts a test's counts again from nothing: for after a question was
-- rewritten so much that the answers given before say nothing about it.
-- The attempts are counted again in batches, as they are asked for.
create or replace function public.cbt_stats_reset(p_test uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_n integer;
begin
  perform pg_advisory_xact_lock(74103, hashtext(p_test::text));
  -- The attempts first: one being deleted at this moment is waited for, and after this none is taken out of the counts twice.
  with again as (
    update public.cbt_attempts c set counted = false where c.test_id = p_test and c.counted returning 1
  )
  select count(*)::integer into v_n from again;
  delete from public.cbt_question_stats s where s.test_id = p_test;
  update public.cbt_stats_state t set attempts = 0, folded_at = now() where t.test_id = p_test;
  return v_n;
end;
$$;

-- How a test's best students answered: the options chosen, per question,
-- by the p_take best ranked attempts. A question where most of them chose
-- one option that the key calls wrong is a question to look at.
--   { "students": how many attempts were read, "rows": { "<question id>": [a, b, c, d], ... } }
create or replace function public.cbt_top_answers(p_test uuid, p_take integer)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with top as (
    select c.answers
      from public.cbt_attempts c
     where c.test_id = p_test and c.ranked
     order by c.score desc, c.id
     limit greatest(1, least(coalesce(p_take, 100), 500))
  ),
  picks as (
    select e.key as question_id,
           (count(*) filter (where e.value = '0'))::integer as a,
           (count(*) filter (where e.value = '1'))::integer as b,
           (count(*) filter (where e.value = '2'))::integer as c,
           (count(*) filter (where e.value = '3'))::integer as d
      from top t
     cross join lateral jsonb_each_text(case when jsonb_typeof(t.answers) = 'object' then t.answers else '{}'::jsonb end) e
     where e.value in ('0', '1', '2', '3')
     group by 1
  )
  select jsonb_build_object(
    'students', (select count(*) from top),
    'rows', coalesce((select jsonb_object_agg(p.question_id, jsonb_build_array(p.a, p.b, p.c, p.d)) from picks p), '{}'::jsonb)
  );
$$;

-- The marks of a test in a few figures, for the top of its review.
create or replace function public.cbt_review_summary(p_test uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'ranked', count(*) filter (where c.ranked),
    'finished', count(*),
    'average', round(avg(c.score) filter (where c.ranked), 2),
    'best', max(c.score) filter (where c.ranked),
    'max_score', max(c.max_score)
  )
    from public.cbt_attempts c
   where c.test_id = p_test and c.submitted_at is not null;
$$;

-- Marks handed back by the portal after an answer was put right and the
-- test published again: each attempt named gets its new marks. Only
-- attempts of the test named that were handed in, and only those whose
-- marks differ. Hands back how many changed.
--   p_rows: [ { "id", "right", "wrong", "blank", "score", "max", "sections": [...] }, ... ]
create or replace function public.cbt_apply_marks(p_test uuid, p_rows jsonb)
returns integer
language sql
security definer
set search_path = public
as $$
  with r as (
    select (e ->> 'id')::uuid as id,
           (e ->> 'right')::integer as right_count,
           (e ->> 'wrong')::integer as wrong_count,
           (e ->> 'blank')::integer as blank_count,
           (e ->> 'score')::numeric(7,2) as score,
           (e ->> 'max')::integer as max_score,
           e -> 'sections' as sections
      from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) e
  ),
  done as (
    update public.cbt_attempts c
       set right_count = r.right_count, wrong_count = r.wrong_count, blank_count = r.blank_count,
           score = r.score, max_score = r.max_score, sections = r.sections
      from r
     where c.id = r.id and c.test_id = p_test and c.submitted_at is not null
       and r.right_count is not null and r.wrong_count is not null and r.blank_count is not null and r.score is not null
       and (c.right_count, c.wrong_count, c.blank_count, c.score, c.max_score, c.sections)
           is distinct from (r.right_count, r.wrong_count, r.blank_count, r.score, r.max_score, r.sections)
    returning 1
  )
  select count(*)::integer from done;
$$;

/* Every test's draft questions and attempts handed in, for the panel's list: one call instead of two a test. */
create or replace function public.cbt_admin_counts()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'drafts', coalesce((select jsonb_object_agg(q.test_id, q.n) from (select test_id, count(*) as n from public.cbt_questions group by test_id) q), '{}'::jsonb),
    'finished', coalesce((select jsonb_object_agg(c.test_id, c.n) from (select test_id, count(*) as n from public.cbt_attempts where submitted_at is not null group by test_id) c), '{}'::jsonb)
  );
$$;

-- ---------------------------------------------------------------------------
-- 4. Housekeeping and the panel's own counts
-- ---------------------------------------------------------------------------

/* A Full Mock sitting closed by the portal because it was left open: no scorecard, no attempt spent, as when the student gives it up. */
alter table public.mock_sittings add column if not exists abandoned_at timestamptz;

create or replace function public.portal_close_abandoned(p_hours integer default 24)
returns integer
language sql
security definer
set search_path = public
as $$
  with closed as (
    update public.mock_sittings s
       set submitted_at = now(), abandoned_at = now()
     where s.submitted_at is null
       and s.started_at < now() - make_interval(hours => greatest(coalesce(p_hours, 24), 6))
    returning 1
  )
  select count(*)::integer from closed;
$$;

-- The light job. Every run: folds what waits on the queue, counts up to
-- p_builds papers that are not counted yet or need a recount, and counts
-- a batch of the CBT answers that wait (three tests, a thousand attempts
-- each). Once a day (the first run after 3 in the morning, India): closes
-- Full Mock sittings left open for more than a day, compares three
-- papers' counts with a full count, counts every CBT answer still
-- waiting, and drops day lists it no longer needs. One at a time: a
-- second call while one runs does nothing. It says what it did.
--
-- A paper it folds or counts stays held until the whole run is over, so
-- the papers are left for last and are few: a candidate handing in one of
-- them meanwhile is answered the old way rather than kept waiting.
create or replace function public.portal_tick(p_builds integer default 3)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_started timestamptz := clock_timestamp();
  v_folded integer := 0;
  v_built integer := 0;
  v_left integer := 0;
  v_note jsonb;
  v_daily jsonb;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_hour integer := extract(hour from (now() at time zone 'Asia/Kolkata'))::integer;
  v_last date;
  v_closed integer := 0;
  v_checked integer := 0;
  v_differed integer := 0;
  v_cbt integer := 0;
  v_cbt_now integer := 0;
  v_same boolean;
  v_n bigint;
  v_error text;
begin
  if not pg_try_advisory_xact_lock(74100, 1) then return jsonb_build_object('busy', true); end if;

  select (s.at at time zone 'Asia/Kolkata')::date into v_last from public.portal_state s where s.key = 'daily';
  if v_hour >= 3 and (v_last is null or v_last < v_today) then
    begin
      v_closed := public.portal_close_abandoned(24);
    exception when others then
      null;
    end;
    for r in
      select s.paper_id from public.watch_marks_state s
       where not s.dirty and s.attempts > 0
       order by s.checked_at nulls first, s.built_at
       limit 3
    loop
      begin
        v_same := public.watch_marks_check(r.paper_id);
        if v_same is not null then v_checked := v_checked + 1; end if;
        if v_same is false then v_differed := v_differed + 1; end if;
      exception when others then
        null;
      end;
    end loop;
    for r in select c.test_id from public.cbt_attempts c where c.ranked and not c.counted group by c.test_id limit 50 loop
      begin
        v_n := public.cbt_stats_fold(r.test_id, 5000);
        if v_n > 0 then v_cbt := v_cbt + v_n; end if;
      exception when others then
        null;
      end;
    end loop;
    delete from public.watch_day_users u where u.day < v_today - 8;
    delete from public.watch_daily d where d.day < v_today - 400;
    delete from public.watch_marks_queue q where not exists (select 1 from public.watch_papers p where p.id = q.paper_id);
    v_daily := jsonb_build_object('closed', v_closed, 'checked', v_checked, 'differed', v_differed, 'cbt', v_cbt);
    insert into public.portal_state as s (key, at, value) values ('daily', now(), v_daily)
    on conflict (key) do update set at = now(), value = excluded.value;
  end if;

  for r in select q.paper_id from public.watch_marks_queue q group by q.paper_id limit 200 loop
    begin
      v_n := public.watch_marks_fold(r.paper_id);
      if v_n > 0 then v_folded := v_folded + v_n; end if;
    exception when others then
      v_error := left(sqlerrm, 300);
      begin
        insert into public.watch_marks_state as s (paper_id, dirty, touched, last_error) values (r.paper_id, true, 1, v_error)
        on conflict (paper_id) do update set dirty = true, touched = s.touched + 1, last_error = v_error;
      exception when others then
        null;
      end;
    end;
  end loop;

  for r in
    select p.id
      from public.watch_papers p
      left join public.watch_marks_state s on s.paper_id = p.id
     where s.paper_id is null or s.dirty
     order by (s.paper_id is null), p.created_at
     limit greatest(coalesce(p_builds, 3), 0)
  loop
    begin
      -- A paper someone else is counting at this moment is theirs: not waited for.
      if public.watch_marks_build(r.id, false, 0) >= 0 then v_built := v_built + 1; end if;
    exception when others then
      null;
    end;
  end loop;
  select count(*) into v_left
    from public.watch_papers p left join public.watch_marks_state s on s.paper_id = p.id
   where s.paper_id is null or s.dirty;

  -- CBT answers that wait: a few tests a run and a batch of each, so the
  -- shares on a student's result follow the students within minutes. A
  -- test another call is counting at this moment is left to it.
  for r in select c.test_id from public.cbt_attempts c where c.ranked and not c.counted group by c.test_id limit 3 loop
    begin
      v_n := public.cbt_stats_fold(r.test_id, 1000);
      if v_n > 0 then v_cbt_now := v_cbt_now + v_n; end if;
    exception when others then
      null;
    end;
  end loop;

  v_note := jsonb_build_object(
    'folded', v_folded, 'built', v_built, 'left', v_left, 'cbt', v_cbt_now,
    'ms', round(extract(epoch from (clock_timestamp() - v_started)) * 1000),
    'daily', v_daily is not null
  );
  insert into public.portal_state as s (key, at, value) values ('tick', now(), v_note)
  on conflict (key) do update set at = now(), value = excluded.value;
  return v_note;
end;
$$;

-- What the database can say about itself, for the card on the panel's
-- Home: how big it is and which tables are the big ones, the jobs it runs
-- on a schedule and how each last went, when the light job last ran, and
-- where the counts stand. Only what can be measured here: the disk the
-- plan allows and the disk's own budget are Supabase's to show.
create or replace function public.portal_health()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jobs jsonb;
  v_tables jsonb;
begin
  begin
    execute $q$
      select coalesce(jsonb_agg(jsonb_build_object(
               'name', j.jobname, 'schedule', j.schedule, 'active', j.active,
               'last_at', r.start_time, 'last_status', r.status,
               'last_ms', round(extract(epoch from (r.end_time - r.start_time)) * 1000)) order by j.jobname), '[]'::jsonb)
        from cron.job j
        left join lateral (
          select d.start_time, d.end_time, d.status
            from cron.job_run_details d
           where d.jobid = j.jobid
             and d.runid > (select coalesce(max(x.runid), 0) - 20000 from cron.job_run_details x)
           order by d.runid desc
           limit 1
        ) r on true
    $q$ into v_jobs;
  exception when others then
    begin
      execute $q$
        select coalesce(jsonb_agg(jsonb_build_object('name', j.jobname, 'schedule', j.schedule, 'active', j.active) order by j.jobname), '[]'::jsonb)
          from cron.job j
      $q$ into v_jobs;
    exception when others then
      v_jobs := null;
    end;
  end;

  select coalesce(jsonb_agg(jsonb_build_object('name', t.relname, 'bytes', t.bytes, 'rows', t.n) order by t.bytes desc), '[]'::jsonb)
    into v_tables
    from (
      select c.relname, pg_total_relation_size(c.oid) as bytes, greatest(c.reltuples, 0)::bigint as n
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind in ('r', 'm')
       order by pg_total_relation_size(c.oid) desc
       limit 8
    ) t;

  return jsonb_build_object(
    'version', public.review_version(),
    'db_bytes', pg_database_size(current_database()),
    'tables', v_tables,
    'jobs', v_jobs,
    'installed_at', (select s.at from public.portal_state s where s.key = 'installed'),
    'tick', (select jsonb_build_object('at', s.at, 'note', s.value) from public.portal_state s where s.key = 'tick'),
    'daily', (select jsonb_build_object('at', s.at, 'note', s.value) from public.portal_state s where s.key = 'daily'),
    'counters', jsonb_build_object(
      'papers', (select count(*) from public.watch_papers),
      'ready', (select count(*) from public.watch_marks_state s where not s.dirty),
      'waiting', (select count(*) from public.watch_marks_queue),
      'checked', (select count(*) from public.watch_marks_state s where s.checked_at is not null),
      'differed', (select coalesce(sum(s.differed), 0) from public.watch_marks_state s),
      'last_checked_at', (select max(s.checked_at) from public.watch_marks_state s),
      'last_error', (select s.last_error from public.watch_marks_state s where s.last_error is not null order by s.built_at desc limit 1)
    ),
    'sittings', jsonb_build_object(
      'open', (select count(*) from public.mock_sittings s where s.submitted_at is null),
      'stale', (select count(*) from public.mock_sittings s where s.submitted_at is null and s.started_at < now() - interval '24 hours'),
      'abandoned', (select count(*) from public.mock_sittings s where s.abandoned_at is not null)
    )
  );
end;
$$;

-- The day's attempts and the students who sat, from the ledger: the days
-- named and what still waits on the queue for them. Null for a day the
-- ledger does not cover in full (the day this file first ran, and before).
--   { "since": day the ledger is whole from, "today": attempts, "week": attempts of the 7 days ending today, "students": who sat today }
create or replace function public.admin_day_counts(p_today date)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with since as (
    select ((s.at at time zone 'Asia/Kolkata')::date + 1) as day from public.portal_state s where s.key = 'installed'
  ),
  waiting as (
    select (a.submitted_at at time zone 'Asia/Kolkata')::date as day, a.user_id
      from public.watch_marks_queue q join public.watch_attempts a on a.id = q.attempt_id
  )
  select jsonb_build_object(
    'since', (select day from since),
    'today', case when p_today >= (select day from since) then
      (select coalesce(sum(d.attempts), 0) from public.watch_daily d where d.day = p_today)
      + (select count(*) from waiting w where w.day = p_today) end,
    'week', case when p_today - 6 >= (select day from since) then
      (select coalesce(sum(d.attempts), 0) from public.watch_daily d where d.day between p_today - 6 and p_today)
      + (select count(*) from waiting w where w.day between p_today - 6 and p_today) end,
    'students', case when p_today >= (select day from since) then
      (select count(*) from (
         select u.user_id from public.watch_day_users u where u.day = p_today
         union
         select w.user_id from waiting w where w.day = p_today and w.user_id is not null) x) end
  );
$$;

/* The Students tile of Home in one pass over the accounts instead of five. */
create or replace function public.admin_profile_counts(p_day_start timestamptz, p_week_start timestamptz, p_today date, p_week_ahead date)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'total', count(*),
    'active', count(*) filter (where pr.is_active),
    'newWeek', count(*) filter (where pr.created_at >= p_week_start),
    'seenToday', count(*) filter (where pr.last_seen_at >= p_day_start),
    'expiring', count(*) filter (where pr.is_active and pr.valid_until >= p_today and pr.valid_until <= p_week_ahead)
  )
    from public.profiles pr
   where pr.role = 'student';
$$;

/* How many switched-on students hold no package: Home shows the number, and need not fetch the list for it. */
create or replace function public.admin_students_without_package_count()
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select count(*)
    from public.profiles pr
   where pr.role = 'student'
     and pr.is_active
     and not exists (select 1 from public.enrollments e where e.user_id = pr.id);
$$;

/*
 * The questions students have flagged as wrong and nobody has looked at
 * yet: one entry per question, as [paper, question, flags, newest flag].
 * The panel's Reports page and Home are answered from this one short list
 * instead of reading every open flag.
 *
 * Written in plpgsql so that this file also runs on a database where the
 * reports table was never made: the table is looked for when the function
 * is called, not when it is created.
 */
create or replace function public.report_groups()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return coalesce((
    select jsonb_agg(jsonb_build_array(g.paper_id, g.question_id, g.flags, g.latest_at))
      from (
        select r.paper_id, r.question_id, count(*) as flags, max(r.created_at) as latest_at
          from public.question_reports r
         where r.resolved_at is null
         group by r.paper_id, r.question_id
      ) g
  ), '[]'::jsonb);
end;
$$;

-- Only the server (service role) may call any of these through the API.
revoke all on function public.review_version() from public, anon, authenticated;
revoke all on function public.watch_marks_enqueue() from public, anon, authenticated;
revoke all on function public.watch_marks_touch_deleted() from public, anon, authenticated;
revoke all on function public.watch_marks_touch_changed() from public, anon, authenticated;
revoke all on function public.watch_marks_build(uuid, boolean, integer) from public, anon, authenticated;
revoke all on function public.watch_marks_fold(uuid) from public, anon, authenticated;
revoke all on function public.watch_cohort_fast(uuid, integer, uuid, integer) from public, anon, authenticated;
revoke all on function public.watch_marks_cohorts(boolean) from public, anon, authenticated;
revoke all on function public.watch_cohorts_fast(uuid[]) from public, anon, authenticated;
revoke all on function public.watch_marks_check(uuid) from public, anon, authenticated;
revoke all on function public.watch_apply_marks(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.watch_attempts_page(uuid, timestamptz, uuid, integer) from public, anon, authenticated;
revoke all on function public.cbt_stats_fold(uuid, integer) from public, anon, authenticated;
revoke all on function public.cbt_stats_forget() from public, anon, authenticated;
revoke all on function public.cbt_question_counts(uuid, integer) from public, anon, authenticated;
revoke all on function public.cbt_stats_reset(uuid) from public, anon, authenticated;
revoke all on function public.cbt_top_answers(uuid, integer) from public, anon, authenticated;
revoke all on function public.cbt_review_summary(uuid) from public, anon, authenticated;
revoke all on function public.cbt_apply_marks(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.cbt_admin_counts() from public, anon, authenticated;
revoke all on function public.portal_close_abandoned(integer) from public, anon, authenticated;
revoke all on function public.portal_tick(integer) from public, anon, authenticated;
revoke all on function public.portal_health() from public, anon, authenticated;
revoke all on function public.admin_day_counts(date) from public, anon, authenticated;
revoke all on function public.admin_profile_counts(timestamptz, timestamptz, date, date) from public, anon, authenticated;
revoke all on function public.admin_students_without_package_count() from public, anon, authenticated;
revoke all on function public.report_groups() from public, anon, authenticated;
grant execute on function public.review_version() to service_role;
grant execute on function public.watch_marks_build(uuid, boolean, integer) to service_role;
grant execute on function public.watch_marks_fold(uuid) to service_role;
grant execute on function public.watch_cohort_fast(uuid, integer, uuid, integer) to service_role;
grant execute on function public.watch_marks_cohorts(boolean) to service_role;
grant execute on function public.watch_cohorts_fast(uuid[]) to service_role;
grant execute on function public.watch_marks_check(uuid) to service_role;
grant execute on function public.watch_apply_marks(uuid, jsonb) to service_role;
grant execute on function public.watch_attempts_page(uuid, timestamptz, uuid, integer) to service_role;
grant execute on function public.cbt_stats_fold(uuid, integer) to service_role;
grant execute on function public.cbt_question_counts(uuid, integer) to service_role;
grant execute on function public.cbt_stats_reset(uuid) to service_role;
grant execute on function public.cbt_top_answers(uuid, integer) to service_role;
grant execute on function public.cbt_review_summary(uuid) to service_role;
grant execute on function public.cbt_apply_marks(uuid, jsonb) to service_role;
grant execute on function public.cbt_admin_counts() to service_role;
grant execute on function public.portal_close_abandoned(integer) to service_role;
grant execute on function public.portal_tick(integer) to service_role;
grant execute on function public.portal_health() to service_role;
grant execute on function public.admin_day_counts(date) to service_role;
grant execute on function public.admin_profile_counts(timestamptz, timestamptz, date, date) to service_role;
grant execute on function public.admin_students_without_package_count() to service_role;
grant execute on function public.report_groups() to service_role;

-- The light job, every ten minutes. Scheduling by the same name again
-- replaces the job. On a database without pg_cron nothing is scheduled
-- and the file still runs to its end: the panel's Home then runs the job
-- itself whenever an admin opens it.
do $$
begin
  perform cron.schedule('portal-tick', '*/10 * * * *', 'select public.portal_tick()');
exception when others then
  raise notice 'pg_cron is not available here, so no job was scheduled: %', sqlerrm;
end
$$;

select jsonb_build_object(
  'review_version', public.review_version(),
  'papers', (select count(*) from public.watch_papers),
  'papers_counted', (select count(*) from public.watch_marks_state s where not s.dirty)
) as review;
