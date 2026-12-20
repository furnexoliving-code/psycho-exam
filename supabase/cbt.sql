-- ---------------------------------------------------------------------------
-- CBT practice tests (run once in the Supabase SQL editor, after schema.sql)
--
-- The portal's second kind of test: an ordinary computer-based test of
-- text questions, each kept in English and in Hindi, four options,
-- sections, a mark for a right answer and a part of a mark off for a wrong
-- one. Built for ALP CBT-2 practice; nothing here is tied to that exam.
--
-- Nobody reads these tables from a browser. The server reads them with its
-- own key, after it has checked who is asking, so the answer key cannot
-- leak through a policy written too wide: there are no policies at all.
--
-- Safe to run again: nothing here drops a table or a row.
-- ---------------------------------------------------------------------------

create table if not exists public.cbt_tests (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique,
  title_en        text not null,
  title_hi        text not null default '',
  /* A short label that groups tests on the list: Part A, Part B, Mathematics. */
  group_label     text not null default '',
  note_en         text not null default '',
  note_hi         text not null default '',
  duration_min    integer not null check (duration_min between 1 and 300),
  /* Marks for a right answer. */
  marks_right     integer not null default 1 check (marks_right between 1 and 10),
  /* The part of a mark off for a wrong answer: 1 and 3 are one third. 0 on top: none. */
  neg_num         integer not null default 1 check (neg_num >= 0),
  neg_den         integer not null default 3 check (neg_den >= 1),
  /* The sections in order: [{ "key": "maths", "en": "Mathematics", "hi": "गणित" }] */
  sections        jsonb not null default '[]'::jsonb,
  /* free: any signed-in student. paid: a student holding any package. */
  access          text not null default 'free' check (access in ('free', 'paid')),
  sort            integer not null default 0,
  is_published    boolean not null default false,
  published_at    timestamptz,
  /* Goes up on every publish; the shared cache of the paper is kept under it. */
  version         integer not null default 0,
  /* Written at publish: the questions as students get them (no answers), and the key. */
  paper           jsonb,
  answer_key      jsonb,
  question_count  integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.cbt_questions (
  id          uuid primary key default gen_random_uuid(),
  test_id     uuid not null references public.cbt_tests(id) on delete cascade,
  position    integer not null default 0,
  /* The key of its section in the test's list. */
  section     text not null default '',
  q_en        text not null default '',
  q_hi        text not null default '',
  /* Four options each. */
  options_en  jsonb not null default '[]'::jsonb,
  options_hi  jsonb not null default '[]'::jsonb,
  /* 0 to 3: which option is right. */
  answer      smallint not null check (answer between 0 and 3),
  explain_en  text not null default '',
  explain_hi  text not null default '',
  image_url   text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists cbt_questions_test_idx on public.cbt_questions (test_id, position);

create table if not exists public.cbt_attempts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  test_id       uuid not null references public.cbt_tests(id) on delete cascade,
  started_at    timestamptz not null default now(),
  /* The database's clock decides when time is up, never the student's. */
  ends_at       timestamptz not null,
  submitted_at  timestamptz,
  /* Came in after the time (and a short grace): marked, but kept out of the ranking. */
  late          boolean not null default false,
  /* The student's first finished attempt, in time: the only one that is ranked. */
  ranked        boolean not null default false,
  lang          text not null default 'en' check (lang in ('en', 'hi')),
  /* { "<question id>": 0..3 }, written once, when the attempt is submitted. */
  answers       jsonb not null default '{}'::jsonb,
  right_count   integer,
  wrong_count   integer,
  blank_count   integer,
  score         numeric(7,2),
  max_score     integer,
  /* [{ "key", "total", "right", "wrong", "blank", "score" }] */
  sections      jsonb,
  seconds_used  integer,
  created_at    timestamptz not null default now()
);
/* One attempt running per student per test. */
create unique index if not exists cbt_attempts_open_idx on public.cbt_attempts (user_id, test_id) where submitted_at is null;
create index if not exists cbt_attempts_user_idx on public.cbt_attempts (user_id, test_id, submitted_at desc);
create index if not exists cbt_attempts_rank_idx on public.cbt_attempts (test_id, score desc) where ranked;

alter table public.cbt_tests enable row level security;
alter table public.cbt_questions enable row level security;
alter table public.cbt_attempts enable row level security;
/* No policies: with row level security on, that closes the tables to every
   browser. Taking the grants away as well means a policy added by mistake
   later still opens nothing. */
revoke all on public.cbt_tests, public.cbt_questions, public.cbt_attempts from anon, authenticated;

-- Starts a student's attempt, or hands back the one already running.
-- One round trip, and the time left is counted by the database's clock.
create or replace function public.cbt_begin(p_user uuid, p_test uuid, p_minutes integer, p_max_attempts integer)
returns table (attempt_id uuid, seconds_left integer, fresh boolean, refused boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  a public.cbt_attempts%rowtype;
begin
  select * into a from public.cbt_attempts c
   where c.user_id = p_user and c.test_id = p_test and c.submitted_at is null;
  if found then
    return query select a.id, greatest(0, floor(extract(epoch from (a.ends_at - now()))))::integer, false, false;
    return;
  end if;

  if (select count(*) from public.cbt_attempts c where c.user_id = p_user and c.test_id = p_test) >= p_max_attempts then
    return query select null::uuid, 0, false, true;
    return;
  end if;

  begin
    insert into public.cbt_attempts (user_id, test_id, ends_at)
    values (p_user, p_test, now() + make_interval(mins => p_minutes))
    returning * into a;
    return query select a.id, p_minutes * 60, true, false;
  exception when unique_violation then
    /* Two tabs opened at once: the other one made the row first. */
    select * into a from public.cbt_attempts c
     where c.user_id = p_user and c.test_id = p_test and c.submitted_at is null;
    return query select a.id, greatest(0, floor(extract(epoch from (a.ends_at - now()))))::integer, false, false;
  end;
end;
$$;

-- Closes an attempt with the marks the server worked out. It closes once:
-- a second call changes nothing and says so. Whether the attempt was in
-- time, and whether it is the student's first, are decided here.
create or replace function public.cbt_finish(
  p_attempt uuid, p_user uuid, p_answers jsonb, p_lang text,
  p_right integer, p_wrong integer, p_blank integer, p_score numeric, p_max integer,
  p_sections jsonb, p_seconds integer, p_grace_sec integer
)
returns table (closed boolean, was_late boolean, was_ranked boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  a public.cbt_attempts%rowtype;
  v_late boolean;
  v_ranked boolean;
begin
  select * into a from public.cbt_attempts c
   where c.id = p_attempt and c.user_id = p_user
   for update;
  if not found then
    return query select false, false, false;
    return;
  end if;
  if a.submitted_at is not null then
    return query select false, a.late, a.ranked;
    return;
  end if;

  v_late := now() > a.ends_at + make_interval(secs => p_grace_sec);
  -- Only a student is ranked: the team tries a test before students see
  -- it, knowing the answers, and must not take a rank from them.
  v_ranked := not v_late and not exists (
    select 1 from public.cbt_attempts c
     where c.user_id = p_user and c.test_id = a.test_id and c.submitted_at is not null
  ) and exists (
    select 1 from public.profiles p where p.id = p_user and p.role = 'student'
  );

  update public.cbt_attempts set
    submitted_at = now(),
    late = v_late,
    ranked = v_ranked,
    lang = case when p_lang = 'hi' then 'hi' else 'en' end,
    answers = coalesce(p_answers, '{}'::jsonb),
    right_count = p_right,
    wrong_count = p_wrong,
    blank_count = p_blank,
    score = p_score,
    max_score = p_max,
    sections = p_sections,
    seconds_used = least(greatest(coalesce(p_seconds, 0), 0), ceil(extract(epoch from (now() - a.started_at)))::integer)
  where id = a.id;

  return query select true, v_late, v_ranked;
end;
$$;

-- Where a score stands among the ranked attempts of a test: how many did
-- better, out of how many.
create or replace function public.cbt_standing(p_test uuid, p_score numeric)
returns table (better bigint, total bigint)
language sql
stable
security definer
set search_path = public
as $$
  select count(*) filter (where c.score > p_score), count(*)
    from public.cbt_attempts c
   where c.test_id = p_test and c.ranked;
$$;

-- How many students have finished each test, for the cards on the list.
create or replace function public.cbt_student_counts()
returns table (test_id uuid, students bigint)
language sql
stable
security definer
set search_path = public
as $$
  select c.test_id, count(distinct c.user_id)
    from public.cbt_attempts c
    join public.profiles p on p.id = c.user_id and p.role = 'student'
   where c.submitted_at is not null
   group by c.test_id;
$$;

/* The server alone calls these. */
revoke all on function public.cbt_begin(uuid, uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.cbt_finish(uuid, uuid, jsonb, text, integer, integer, integer, numeric, integer, jsonb, integer, integer) from public, anon, authenticated;
revoke all on function public.cbt_standing(uuid, numeric) from public, anon, authenticated;
revoke all on function public.cbt_student_counts() from public, anon, authenticated;
grant execute on function public.cbt_begin(uuid, uuid, integer, integer) to service_role;
grant execute on function public.cbt_finish(uuid, uuid, jsonb, text, integer, integer, integer, numeric, integer, jsonb, integer, integer) to service_role;
grant execute on function public.cbt_standing(uuid, numeric) to service_role;
grant execute on function public.cbt_student_counts() to service_role;
