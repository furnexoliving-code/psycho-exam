-- ============================================================================
-- KAUTILYA CLASSES — Watch Table Test
--
-- Run once in the Supabase SQL editor, AFTER supabase/schema.sql (which creates
-- profiles and the is_admin() helper). Safe to re-run.
-- ============================================================================

create table if not exists public.watch_papers (
  id                    uuid primary key default gen_random_uuid(),
  slug                  text not null unique,
  title                 text not null default 'Watch Table Test',
  display_name          text not null default 'Watch Table Test - 1 (Easy Level)',

  -- The two clocks, in minutes.
  instruction_time_min  integer not null default 5 check (instruction_time_min between 1 and 120),
  time_limit_min        integer not null default 10 check (time_limit_min between 1 and 300),

  is_published          boolean not null default false,

  /*
   * Which controls the candidate gets. Every key is optional; the app falls
   * back to its own default when one is missing, so adding a new switch here
   * needs no migration.
   *
   *   showInstructionsButton, showQuestionPaperButton,
   *   allowPause, allowFullscreen, lockScroll, overflowQuestions
   */
  features              jsonb not null default '{}'::jsonb,

  /* The eight rim positions: [{direction, letter, value}]. */
  cells                 jsonb not null default '[]'::jsonb,
  /* The worked example on the instruction screen. */
  example_cells         jsonb not null default '[]'::jsonb,
  /* When set, the exam shows this image instead of drawing the diagram. */
  image_url             text,

  /* Instruction paragraphs: [{en, hi}]. */
  instructions          jsonb not null default '[]'::jsonb,

  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create table if not exists public.watch_questions (
  id          uuid primary key default gen_random_uuid(),
  paper_id    uuid not null references public.watch_papers on delete cascade,
  position    integer not null default 0,
  prompt_en   text not null,
  prompt_hi   text not null default '',
  /* The five numbers offered, in the order they are shown. */
  options     jsonb not null default '[]'::jsonb,
  /* Never sent to a candidate — see watch_questions_public below. */
  answer      integer not null,
  /* How the answer is reached, shown on the review screen after submitting. */
  working_en  text not null default '',
  working_hi  text not null default ''
);

create index if not exists watch_questions_paper_idx
  on public.watch_questions (paper_id, position);

alter table public.watch_papers    enable row level security;
alter table public.watch_questions enable row level security;

drop policy if exists watch_papers_read on public.watch_papers;
create policy watch_papers_read on public.watch_papers
  for select using (is_published or public.is_admin());

drop policy if exists watch_papers_admin on public.watch_papers;
create policy watch_papers_admin on public.watch_papers
  for all using (public.is_admin()) with check (public.is_admin());

-- Only admins touch the questions table directly: it holds the answer key.
drop policy if exists watch_questions_admin on public.watch_questions;
create policy watch_questions_admin on public.watch_questions
  for all using (public.is_admin()) with check (public.is_admin());

-- The topic label is selected by the view below, so it must exist first. On a
-- database that already has it this is a no-op; on a fresh one, creating the
-- view before the column made the whole file fail at this point.
alter table public.watch_questions
  /* Free-form label used for the topic breakdown, e.g. "Opposite". */
  add column if not exists topic text not null default '';

-- ---------------------------------------------------------------------------
-- Key-free view. Candidates read this; `answer` never leaves the server for
-- them, and scoring happens in the submit route with the service-role client.
-- ---------------------------------------------------------------------------
drop view if exists public.watch_questions_public;
create view public.watch_questions_public
with (security_invoker = true) as
  select id, paper_id, position, prompt_en, prompt_hi, options, topic
  from public.watch_questions;

drop policy if exists watch_questions_read_via_view on public.watch_questions;
create policy watch_questions_read_via_view on public.watch_questions
  for select using (
    exists (
      select 1 from public.watch_papers p
      where p.id = paper_id and p.is_published
    )
  );

-- The view is security_invoker, so reading it checks the READER's rights on
-- the table underneath. A blanket revoke would therefore break the view as
-- well — including for the candidates it exists to serve. Grant the safe
-- columns instead: `answer` and the worked solution are simply not among them,
-- so no query can reach them, whatever it selects. Row level security still
-- decides WHICH rows, and the grants decide which columns; neither alone is
-- load-bearing.
revoke select on public.watch_questions from anon, authenticated;
grant select (id, paper_id, position, prompt_en, prompt_hi, options, topic)
  on public.watch_questions to anon, authenticated;
grant select on public.watch_questions_public to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Storage for uploaded diagrams.
-- Create a PUBLIC bucket named "watch-diagrams" in the Supabase dashboard
-- (Storage -> New bucket -> Public), then run these policies.
-- ---------------------------------------------------------------------------
drop policy if exists watch_diagrams_read on storage.objects;
create policy watch_diagrams_read on storage.objects
  for select using (bucket_id = 'watch-diagrams');

drop policy if exists watch_diagrams_write on storage.objects;
create policy watch_diagrams_write on storage.objects
  for all using (bucket_id = 'watch-diagrams' and public.is_admin())
  with check (bucket_id = 'watch-diagrams' and public.is_admin());

-- ---------------------------------------------------------------------------
-- Attempts, and the cohort statistics the T-score needs
-- ---------------------------------------------------------------------------
create table if not exists public.watch_attempts (
  id            uuid primary key default gen_random_uuid(),
  paper_id      uuid not null references public.watch_papers on delete cascade,
  /* Null for a candidate who took the paper without signing in. */
  user_id       uuid references auth.users on delete set null,
  marks         integer not null,
  total         integer not null,
  attempted     integer not null default 0,
  submitted_at  timestamptz not null default now()
);

create index if not exists watch_attempts_paper_idx
  on public.watch_attempts (paper_id, submitted_at desc);

alter table public.watch_attempts enable row level security;

-- Candidates may see their own; admins see the cohort. Rows are written by the
-- scoring route with the service-role client, which bypasses these.
drop policy if exists watch_attempts_own on public.watch_attempts;
create policy watch_attempts_own on public.watch_attempts
  for select using (user_id = auth.uid() or public.is_admin());

/*
 * Reference statistics for the T-score.
 *
 * T = 50 + 10 * (marks - mean) / sd
 *
 * Early on there is no cohort to average, so an admin can enter the mean and
 * standard deviation from their own past data. Once at least
 * `stats_min_attempts` papers have been submitted, the live cohort is used
 * instead.
 */
alter table public.watch_papers
  add column if not exists reference_mean   numeric,
  add column if not exists reference_sd     numeric,
  add column if not exists stats_min_attempts integer not null default 5;

-- ---------------------------------------------------------------------------
-- Result-screen extras: cut off, expert comment, topics, timing
-- ---------------------------------------------------------------------------
alter table public.watch_papers
  /* Marks needed to qualify. Null hides the badge entirely. */
  add column if not exists cut_off_marks   integer,
  /* RRB's own bar is a T-score of 42; either or both may be set. */
  add column if not exists cut_off_tscore  numeric,
  add column if not exists expert_comment  text;

alter table public.watch_attempts
  add column if not exists duration_sec integer;

-- Was added for a T-score at insert time that was never written; every row
-- carried a null that looked like missing data in an export.
alter table public.watch_attempts drop column if exists t_score;

-- ---------------------------------------------------------------------------
-- Presentation controls (added later)
--
-- These let an admin change how the paper LOOKS without touching code: the
-- size of the question text, and how wide the uploaded diagram is drawn.
-- Safe to re-run.
-- ---------------------------------------------------------------------------
alter table public.watch_papers
  add column if not exists font_scale numeric not null default 1.0,
  add column if not exists image_width_pct integer not null default 100,
  add column if not exists example_text jsonb not null default '[]'::jsonb;

-- Keep them inside sane bounds, so a stray value cannot make a paper unreadable.
alter table public.watch_papers drop constraint if exists watch_papers_font_scale_ck;
alter table public.watch_papers
  add constraint watch_papers_font_scale_ck check (font_scale between 0.7 and 2.0);

alter table public.watch_papers drop constraint if exists watch_papers_image_width_ck;
alter table public.watch_papers
  add constraint watch_papers_image_width_ck check (image_width_pct between 30 and 100);

-- ---------------------------------------------------------------------------
-- Per-question responses (added later)
--
-- An attempt stored only its total, so nothing could answer "which question
-- did the batch get wrong?" — the question most worth reteaching. This keeps
-- what was chosen for each question: { "<question id>": <option chosen> }.
-- Safe to re-run. Attempts recorded before this arrive as {} and are simply
-- not counted in the breakdown.
-- ---------------------------------------------------------------------------
alter table public.watch_attempts
  add column if not exists responses jsonb not null default '{}'::jsonb;

-- ---------------------------------------------------------------------------
-- Attempt limits (added later)
--
-- How many times one candidate may sit a paper. NULL means no limit, which is
-- the behaviour every existing paper already had, so adding the column changes
-- nothing until an admin sets a number.
-- ---------------------------------------------------------------------------
alter table public.watch_papers
  add column if not exists max_attempts integer;

alter table public.watch_papers drop constraint if exists watch_papers_max_attempts_ck;
alter table public.watch_papers
  add constraint watch_papers_max_attempts_ck
  check (max_attempts is null or max_attempts between 1 and 100);

-- Counting a candidate's own attempts is the commonest query on this table
-- once limits exist.
create index if not exists watch_attempts_user_paper_idx
  on public.watch_attempts (user_id, paper_id);

-- ---------------------------------------------------------------------------
-- Accounts are issued, not self-created
--
-- Students sign in with a mobile number the institute gives them, so the
-- number has to identify exactly one account. Without this a second account on
-- the same number would make logins ambiguous.
-- ---------------------------------------------------------------------------
create unique index if not exists profiles_phone_unique
  on public.profiles (phone)
  where phone <> '';

alter table public.profiles
  add column if not exists is_active boolean not null default true;

-- ---------------------------------------------------------------------------
-- What the candidate's result shows (added later)
--
-- Which panels appear is the institute's decision, not the code's. Stored as
-- flags rather than columns so a new panel does not need a migration. An
-- absent key means "show", so every existing paper keeps what it had.
-- ---------------------------------------------------------------------------
alter table public.watch_papers
  add column if not exists result_view jsonb not null default '{}'::jsonb;

-- ---------------------------------------------------------------------------
-- Which Following Directions test a paper belongs to (added later)
--
-- The same engine serves three: a watch table, a letter table and a number
-- table. Existing papers are watch tables, which is the default, so nothing
-- moves when this arrives.
-- ---------------------------------------------------------------------------
alter table public.watch_papers
  add column if not exists category text not null default 'watch';

-- The category constraint itself is set once, at the end of this file, where
-- the last category is added: a re-run must never re-add a narrower one
-- over papers that already carry a category it does not list.

-- ---------------------------------------------------------------------------
-- The order papers are listed in (added later)
--
-- Without this the order was whatever the papers happened to be created in,
-- which is rarely the order a student should meet them. Equal numbers fall
-- back to creation order, so leaving every paper at 0 changes nothing.
-- ---------------------------------------------------------------------------
alter table public.watch_papers
  add column if not exists sort_order integer not null default 0;

create index if not exists watch_papers_order_idx
  on public.watch_papers (category, sort_order, created_at);

-- ---------------------------------------------------------------------------
-- One sitting of a paper (added later)
--
-- Two things were taken on trust from the browser: how long the candidate
-- spent, and that they were sitting the paper once. Both now have a row here.
--
-- started_at is the server's clock, so the time spent is measured rather than
-- reported. The partial unique index allows exactly ONE unsubmitted sitting
-- per candidate per paper, so a second tab joins the sitting already running
-- instead of starting a fresh one with a fresh clock.
-- ---------------------------------------------------------------------------
create table if not exists public.watch_sessions (
  id            uuid primary key default gen_random_uuid(),
  paper_id      uuid not null references public.watch_papers on delete cascade,
  user_id       uuid not null references auth.users on delete cascade,
  started_at    timestamptz not null default now(),
  submitted_at  timestamptz
);

alter table public.watch_sessions
  /* When the questions opened: the test clock starts here, not at page load. */
  add column if not exists questions_started_at timestamptz,
  /* What was answered, kept at submit. Later visits are marked from this copy,
     never from answers sent up afterwards — marking arbitrary answers on
     demand would hand the key out one guess at a time. */
  add column if not exists responses jsonb;

create unique index if not exists watch_sessions_one_open
  on public.watch_sessions (paper_id, user_id)
  where submitted_at is null;

create index if not exists watch_sessions_lookup
  on public.watch_sessions (user_id, paper_id, started_at desc);

alter table public.watch_sessions enable row level security;

-- Written only by the server with the service-role client. A candidate may
-- read their own, which is what the exam page needs; nobody writes through
-- this policy.
drop policy if exists watch_sessions_own on public.watch_sessions;
create policy watch_sessions_own on public.watch_sessions
  for select using (user_id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------------
-- Question counts, grouped in the database (added later)
--
-- The dashboard used to fetch one row per question across the whole
-- catalogue just to count them, and past a thousand questions the count went
-- quietly wrong. security_invoker: a candidate counts only what they may
-- read, which is the published papers.
-- ---------------------------------------------------------------------------
drop view if exists public.watch_question_counts;
create view public.watch_question_counts
with (security_invoker = true) as
  select paper_id, count(*)::integer as question_count
  from public.watch_questions
  group by paper_id;

grant select on public.watch_question_counts to anon, authenticated;

-- ---------------------------------------------------------------------------
-- The cohort, as one aggregate (added later)
--
-- Every result view used to fetch every attempt of the paper to work out a
-- mean, a standard deviation and a rank — and past a thousand rows the
-- fetch was quietly cut short, so the figures were wrong for exactly the
-- papers with the most candidates. The database now does the sum.
--
-- One mark per candidate: their LATEST attempt, over the paper's current
-- length. Rows with no account (from before accounts were required) each
-- count once. Everyone EXCEPT p_user is summed, so the caller can add the
-- candidate's own contribution — the mark just recorded, or their previous
-- latest — and rank them against everyone else. p_user may be null: then
-- everyone is "others".
-- ---------------------------------------------------------------------------
create or replace function public.watch_cohort(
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
language sql
stable
security invoker
set search_path = public
as $$
  with latest as (
    select distinct on (coalesce(a.user_id, a.id)) a.user_id, a.marks
    from public.watch_attempts a
    where a.paper_id = p_paper and a.total = p_total
    order by coalesce(a.user_id, a.id), a.submitted_at desc
  )
  select
    count(*) filter (where user_id is distinct from p_user)::integer,
    coalesce(sum(marks) filter (where user_id is distinct from p_user), 0)::bigint,
    coalesce(sum(marks * marks) filter (where user_id is distinct from p_user), 0)::bigint,
    count(*) filter (where user_id is distinct from p_user and marks > p_marks)::integer,
    count(*) filter (where user_id is distinct from p_user and marks < p_marks)::integer,
    (select l.marks from latest l where p_user is not null and l.user_id = p_user limit 1)
  from latest;
$$;

grant execute on function public.watch_cohort(uuid, integer, uuid, integer)
  to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- A cleared worked example stays cleared (added later)
--
-- The example paragraphs defaulted to an empty list, which the app read as
-- "never set" and replaced with the sample's wording — so an institute that
-- deleted the example got it straight back. Null now means never set; an
-- empty list is a choice.
-- ---------------------------------------------------------------------------
--
-- The empty lists of before are turned into "never set" ONCE: while the
-- column still refuses null, which only a database from before this step
-- does. Done again on a later run, the update brought the sample's wording
-- back to every paper whose example is an empty list on purpose.
do $example_text$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'watch_papers'
                and column_name = 'example_text' and is_nullable = 'NO') then
    alter table public.watch_papers alter column example_text drop not null;
    alter table public.watch_papers alter column example_text set default null;
    update public.watch_papers set example_text = null where example_text = '[]'::jsonb;
  end if;
end
$example_text$;

-- ---------------------------------------------------------------------------
-- Accounts are the institute's to change, not the student's (added later)
--
-- The original profiles_update_own policy let a signed-in user update their
-- own row with no column restriction — including `role`. A student could set
-- role = 'admin' from the browser console and pass every admin check on the
-- next request. Nothing in the site lets a student edit their own profile, so
-- the policy goes, and the table-level UPDATE right goes with it: the admin
-- panel writes profiles through the service-role client, which is unaffected.
-- ---------------------------------------------------------------------------
drop policy if exists profiles_update_own on public.profiles;
revoke insert, update, delete on public.profiles from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Accounts come only from the admin panel (added later)
--
-- The Supabase auth API is public, and the anon key is in every browser. Even
-- with sign-up turned off in the dashboard (do that too: Authentication →
-- Providers → Email → untick "Allow new users to sign up"), the profile row
-- for a new user is created here, and it must not be a working account unless
-- the admin panel made it. The panel marks the users it creates in
-- app_metadata, which only the service-role key can write; anything without
-- that mark starts switched off, and shows up as Off in the students list.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, roll_no, phone, is_active)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'roll_no', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    coalesce((new.raw_app_meta_data ->> 'issued')::boolean, false)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- The second lock, enforced by the database too (added later)
--
-- Every admin policy rests on is_admin(). With the panel behind an
-- authenticator, the database must ask the same question: a token that
-- came from the password alone (aal1) is not an admin's token. Only a
-- session that has passed the second factor (aal2) is. The admin's own
-- profile row stays readable through the `id = auth.uid()` arm of its
-- policy, which is all the set-up and code pages need.
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  )
  and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2';
$$;

-- ---------------------------------------------------------------------------
-- One-time changes (added later)
--
-- Some changes must run exactly once, not on every re-run of this file: a
-- setting the institute may later change by hand must not be reset each time
-- the file is run again. Each is named here and recorded once applied.
-- ---------------------------------------------------------------------------
create table if not exists public.portal_migrations (
  name        text primary key,
  applied_at  timestamptz not null default now()
);
alter table public.portal_migrations enable row level security;
-- No policies: only the SQL editor and the service role can see this table.

-- Pause off on every paper. The hall has no pause button, and a paper whose
-- clock can be stopped is one whose time the server cannot vouch for. A
-- paper that needs it can be switched back on in its settings; this does
-- not run a second time.
do $$
begin
  if not exists (select 1 from public.portal_migrations where name = 'pause-off') then
    update public.watch_papers
      set features = coalesce(features, '{}'::jsonb) || '{"allowPause": false}'::jsonb;
    insert into public.portal_migrations (name) values ('pause-off');
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- A third role: staff (added later)
--
-- An office member who resets students' passwords and nothing else. Not an
-- admin: is_admin() stays false for them, so every admin policy and page
-- stays closed; their one page checks the role itself and works through the
-- service role on the server.
-- ---------------------------------------------------------------------------
-- The constraint itself is set once, below, where the editor role is added:
-- a re-run of this file must never re-add a narrower one over rows that
-- already carry a role it does not list.

-- ---------------------------------------------------------------------------
-- A fourth role: editor (added later)
--
-- A test setter: writes, illustrates and publishes papers, and nothing
-- else. Not an admin — is_admin() stays false, so students, results and
-- attempts stay closed — but the paper and question policies, and the
-- picture bucket, now ask can_edit_papers(), which is true for the admin
-- and the editor alike. Like is_admin(), only for a session that has passed
-- the second factor.
-- ---------------------------------------------------------------------------
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('student', 'admin', 'staff', 'editor', 'viewer'));

create or replace function public.can_edit_papers()
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'editor')
  )
  and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2';
$$;

drop policy if exists watch_papers_read on public.watch_papers;
create policy watch_papers_read on public.watch_papers
  for select using (is_published or public.can_edit_papers());

drop policy if exists watch_papers_admin on public.watch_papers;
create policy watch_papers_admin on public.watch_papers
  for all using (public.can_edit_papers()) with check (public.can_edit_papers());

drop policy if exists watch_questions_admin on public.watch_questions;
create policy watch_questions_admin on public.watch_questions
  for all using (public.can_edit_papers()) with check (public.can_edit_papers());

drop policy if exists watch_diagrams_write on storage.objects;
create policy watch_diagrams_write on storage.objects
  for all using (bucket_id = 'watch-diagrams' and public.can_edit_papers())
  with check (bucket_id = 'watch-diagrams' and public.can_edit_papers());

-- Finding a student by part of a name or number, out of thousands, without
-- reading every row each time. Trigram indexes are what serve a "contains"
-- search; a plain index cannot.
create extension if not exists pg_trgm;
create index if not exists profiles_name_trgm_idx
  on public.profiles using gin (full_name gin_trgm_ops);
create index if not exists profiles_phone_trgm_idx
  on public.profiles using gin (phone gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- Letter answers (added later)
--
-- The Letter Table offers letters, not numbers, so an option or answer is
-- now either a whole number or a short letter label. The options column was
-- always JSON and takes both; the answer column was an integer and becomes
-- JSON too, keeping every existing number as a number. Guarded so that a
-- re-run on a database already converted changes nothing.
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'watch_questions'
      and column_name = 'answer' and data_type <> 'jsonb'
  ) then
    alter table public.watch_questions
      alter column answer type jsonb using to_jsonb(answer);
  end if;
end $$;

-- A paper made under the Letter or Number Table used to be given the Watch
-- Table's name on its tabs and instruction heading. Papers still carrying
-- that default take their own test's name; a name the admin wrote is kept.
update public.watch_papers set title = 'Letter Table Test'
  where category = 'letter' and title = 'Watch Table Test';
update public.watch_papers set title = 'Number Table Test'
  where category = 'number' and title = 'Watch Table Test';

-- ---------------------------------------------------------------------------
-- Battery 5: the Perceptual Speed Test (added later)
--
-- A fourth kind of paper on the same engine: each question is a picture,
-- and the candidate picks which of five pictures below it is identical.
-- Papers keep their table, sittings, attempts, cohort and result; only what
-- a question holds grows — a picture, and optionally a picture per option.
-- The Following Directions papers are untouched: their questions have no
-- picture, and nothing about them changes.
-- ---------------------------------------------------------------------------
-- (The category constraint is set once, at the end of this file.)

alter table public.watch_questions
  /* The figure the candidate must match, for a Perceptual Speed question. */
  add column if not exists image_url text,
  /* A picture per option, in option order; null when the options are plain letters. */
  add column if not exists option_images jsonb;

-- The key-free view and its grant carry the two picture columns too; the
-- answer stays out of both, as before.
drop view if exists public.watch_questions_public;
create view public.watch_questions_public
with (security_invoker = true) as
  select id, paper_id, position, prompt_en, prompt_hi, options, topic, image_url, option_images
  from public.watch_questions;

revoke select on public.watch_questions from anon, authenticated;
grant select (id, paper_id, position, prompt_en, prompt_hi, options, topic, image_url, option_images)
  on public.watch_questions to anon, authenticated;
grant select on public.watch_questions_public to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Batteries 1, 3 and 4 (added later)
--
-- Memory, Depth Perception and Power of Observation: picture papers on the
-- same engine as the Perceptual Speed Test. Nothing new is stored for them
-- beyond the category; what each shows before or beside its questions is
-- kept with the paper's features. The Yes or No Test (yesno) and the Find
-- 6 and Find 9 Tests (find6, find9) ride the same engine with text
-- questions the portal builds: a pair of numbers, or four lettered groups
-- of digits. The Octagonal and Same Circle Tests (octagonal, circle) are
-- picture papers on the Same Figure engine. The Memory Test's own kinds
-- (house, fignum, railway, figfig, and vehicle: the Vehicle & Signal
-- Position Test of the railway's mock for CEN 01/2025) run on its
-- schedule, a study screen before each part's questions.
-- ---------------------------------------------------------------------------
-- The last five kinds (asm_...) are the Station Master test's: supabase/station-master.sql is what adds them, and they are listed here so that a later run of this file does not refuse a Station Master paper.
alter table public.watch_papers drop constraint if exists watch_papers_category_ck;
alter table public.watch_papers
  add constraint watch_papers_category_ck
  check (category in ('watch', 'letter', 'number', 'figure', 'memory', 'depth', 'observation', 'yesno', 'find6', 'find9', 'octagonal', 'circle', 'brick', 'similarity', 'similarity2', 'house', 'fignum', 'railway', 'figfig', 'vehicle', 'signal', 'letter2', 'figure2', 'asm_intelligence', 'asm_attention', 'asm_spatial', 'asm_ordering', 'asm_personality'));

-- ---------------------------------------------------------------------------
-- Portal settings (added later)
--
-- Small switches the admin flips from the panel, such as which batteries
-- the student dashboard shows. No policies: only the server, through the
-- service role, reads or writes them.
-- ---------------------------------------------------------------------------
create table if not exists public.portal_settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);
alter table public.portal_settings enable row level security;

-- ---------------------------------------------------------------------------
-- Account validity (added later)
--
-- An account is issued for a course that ends. Past this date the student
-- cannot sign in, and the panel shows the account as expired; the results
-- stay. Null means no end date, which is what every existing account has,
-- so adding the column changes nothing until an admin sets a date.
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists valid_until date;

-- ---------------------------------------------------------------------------
-- Who did what in the panel (added later)
--
-- With more than one person in the panel, a deleted paper or a reset
-- password needs a name against it. Written only by the server; read in the
-- panel by the admin. No policies: the service role alone touches it.
-- ---------------------------------------------------------------------------
create table if not exists public.audit_log (
  id          bigserial primary key,
  at          timestamptz not null default now(),
  actor_id    uuid,
  actor_name  text not null default '',
  actor_role  text not null default '',
  action      text not null,
  details     text not null default ''
);
alter table public.audit_log enable row level security;
create index if not exists audit_log_at_idx on public.audit_log (at desc);

-- Ranking a mark among a paper's attempts is the commonest cohort query.
create index if not exists watch_attempts_paper_marks_idx
  on public.watch_attempts (paper_id, marks);

-- ---------------------------------------------------------------------------
-- The cohort figures of many papers at once (added later)
--
-- The dashboard shows a student's best T-score in every battery, which
-- needs each attempted paper's mean and standard deviation: one call for
-- all of them rather than one per paper. One mark per candidate, their
-- latest, over the paper's current length — the same rule as watch_cohort.
-- ---------------------------------------------------------------------------
create or replace function public.watch_cohorts(p_papers uuid[])
returns table (paper_id uuid, total integer, n integer, mean double precision, sd double precision)
language sql
stable
security definer set search_path = public
as $$
  with latest as (
    select distinct on (a.paper_id, coalesce(a.user_id, a.id))
      a.paper_id, a.total, a.marks
    from public.watch_attempts a
    where a.paper_id = any (p_papers)
    order by a.paper_id, coalesce(a.user_id, a.id), a.submitted_at desc
  )
  select
    l.paper_id,
    l.total,
    count(*)::integer,
    avg(l.marks)::double precision,
    coalesce(stddev_pop(l.marks), 0)::double precision
  from latest l
  group by l.paper_id, l.total;
$$;
grant execute on function public.watch_cohorts(uuid[]) to service_role;

-- The latest attempt per candidate, in the order the cohort functions
-- walk it: one index scan instead of a sort over the whole table.
create index if not exists watch_attempts_latest_idx
  on public.watch_attempts (paper_id, (coalesce(user_id, id)), submitted_at desc);

-- ---------------------------------------------------------------------------
-- Full Mock tests (added later)
--
-- A full mock strings five published papers, one per battery, into one
-- sitting in the hall's order: Test 1 to Test 5, each with its own
-- instruction screen and clock, a short gap between. The papers stay what
-- they are; a mock only names them in order. The sitting keeps which test
-- the candidate is on, and the result keeps the five marks and T-scores,
-- the composite and whether every battery cleared the bar.
-- ---------------------------------------------------------------------------
create table if not exists public.mock_tests (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique,
  name            text not null,
  /* The papers in order, Test 1 first. */
  paper_ids       uuid[] not null default '{}',
  gap_min         integer not null default 1 check (gap_min between 0 and 30),
  opens_at        timestamptz,
  closes_at       timestamptz,
  max_attempts    integer check (max_attempts is null or max_attempts between 1 and 100),
  /* The bar every battery must clear. RRB's own is a T-score of 42. */
  cut_off_tscore  numeric not null default 42,
  is_published    boolean not null default false,
  sort_order      integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
alter table public.mock_tests enable row level security;
drop policy if exists mock_tests_read on public.mock_tests;
create policy mock_tests_read on public.mock_tests
  for select using (is_published or public.is_admin());
grant select on public.mock_tests to authenticated;

create table if not exists public.mock_sittings (
  id              uuid primary key default gen_random_uuid(),
  mock_id         uuid not null references public.mock_tests on delete cascade,
  user_id         uuid not null references auth.users on delete cascade,
  started_at      timestamptz not null default now(),
  /* Which test the candidate is on: 0 is Test 1. */
  step            integer not null default 0,
  /* When the current step began — the gap before it starts here. */
  step_started_at timestamptz not null default now(),
  /* The attempt recorded for each finished step, in order. */
  attempt_ids     uuid[] not null default '{}',
  submitted_at    timestamptz
);
alter table public.mock_sittings enable row level security;
create unique index if not exists mock_sittings_one_open
  on public.mock_sittings (mock_id, user_id) where submitted_at is null;
create index if not exists mock_sittings_user_idx on public.mock_sittings (user_id, started_at desc);

create table if not exists public.mock_results (
  id            uuid primary key default gen_random_uuid(),
  mock_id       uuid not null references public.mock_tests on delete cascade,
  user_id       uuid references auth.users on delete set null,
  sitting_id    uuid references public.mock_sittings on delete set null,
  /* One entry per test: paper, marks, total, T-score, cleared the bar. */
  tests         jsonb not null default '[]'::jsonb,
  composite     numeric,
  qualified     boolean,
  duration_sec  integer,
  submitted_at  timestamptz not null default now()
);
alter table public.mock_results enable row level security;
drop policy if exists mock_results_own on public.mock_results;
create policy mock_results_own on public.mock_results
  for select using (user_id = auth.uid() or public.is_admin());
grant select on public.mock_results to authenticated;
create index if not exists mock_results_mock_idx on public.mock_results (mock_id, composite desc);
create index if not exists mock_results_user_idx on public.mock_results (user_id, submitted_at desc);

-- ---------------------------------------------------------------------------
-- Papers kept for Full Mocks only (added later)
--
-- A paper a student can sit in sectional practice is no test of them in a
-- Full Mock. This marks a published paper as the mock's alone: it is left
-- out of the sectional lists and opens only inside a mock sitting. Off on
-- every existing paper, so nothing moves.
-- ---------------------------------------------------------------------------
alter table public.watch_papers
  add column if not exists mock_only boolean not null default false;

-- ---------------------------------------------------------------------------
-- Candidate photos (added later)
--
-- A student may give a photo of themselves; it is drawn in the exam header,
-- as the hall's screen shows the candidate's. The file lives in a PRIVATE
-- bucket and is served only through the portal (/api/photo), to the student
-- and the panel: a public bucket would make every photo a link anyone could
-- open. The row keeps the file's path; nothing else about the account is
-- the student's to change.
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists photo_path text;

insert into storage.buckets (id, name, public)
  values ('student-photos', 'student-photos', false)
  on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Login guard and one device at a time (added later)
--
-- Five wrong passwords in a row lock a mobile number out for ten minutes;
-- the count lives here, read and written with the service role only. A
-- student's sign-in also stamps the account with the device's id; a
-- request from any other device is signed out, so one account is never
-- open in two places at once.
-- ---------------------------------------------------------------------------
create table if not exists public.login_locks (
  phone        text primary key,
  failures     integer not null default 0,
  locked_until timestamptz,
  updated_at   timestamptz not null default now()
);
alter table public.login_locks enable row level security;

alter table public.profiles
  add column if not exists session_id text;

-- ---------------------------------------------------------------------------
-- Question reports and last seen (added later)
--
-- A student can flag a question from the review ("there is a mistake");
-- the panel lists the open flags per question and clears them. The
-- profile keeps when the student was last on the portal (to the hour), so
-- the team can see who has gone quiet.
-- ---------------------------------------------------------------------------
create table if not exists public.question_reports (
  id          bigserial primary key,
  paper_id    uuid not null references public.watch_papers on delete cascade,
  question_id uuid not null,
  user_id     uuid references auth.users on delete set null,
  note        text not null default '',
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);
alter table public.question_reports enable row level security;
create index if not exists question_reports_open_idx
  on public.question_reports (paper_id, question_id) where resolved_at is null;

alter table public.profiles
  add column if not exists last_seen_at timestamptz;

-- ---------------------------------------------------------------------------
-- Test series (added later)
--
-- A battery may hold many kinds of test ("Hidden Cube Test", "Figure
-- Counting Test", …), each with many papers. The series is the group a
-- paper is shown under in practice; blank means the category's own name,
-- so every existing paper stays where it was.
-- ---------------------------------------------------------------------------
alter table public.watch_papers
  add column if not exists series text;

-- ---------------------------------------------------------------------------
-- Packages, enrollments and orders (added later; same as supabase/packages.sql)
-- ---------------------------------------------------------------------------

create table if not exists public.packages (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique,
  /* Which exam's test series: alp, asm, train-operator ... */
  exam           text not null default 'alp',
  name           text not null,
  name_hi        text not null default '',
  /* sectional = practice papers; full = Full Mocks; combo = both. */
  kind           text not null check (kind in ('sectional', 'full', 'combo')),
  price_inr      integer not null default 0 check (price_inr >= 0),
  mrp_inr        integer check (mrp_inr is null or mrp_inr >= 0),
  /* How long a purchase lasts; null for no end. */
  validity_days  integer check (validity_days is null or validity_days > 0),
  description    text not null default '',
  is_published   boolean not null default false,
  sort_order     integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
alter table public.packages enable row level security;
drop policy if exists packages_read on public.packages;
create policy packages_read on public.packages
  for select using (is_published or public.is_admin());
grant select on public.packages to authenticated, anon;

create table if not exists public.enrollments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users on delete cascade,
  package_id  uuid not null references public.packages on delete cascade,
  /* institute = given by Kautilya Classes; purchase = paid online. */
  source      text not null default 'institute' check (source in ('institute', 'purchase')),
  starts_at   timestamptz not null default now(),
  /* Null: no end. */
  expires_at  timestamptz,
  order_id    uuid,
  note        text not null default '',
  created_at  timestamptz not null default now(),
  unique (user_id, package_id)
);
alter table public.enrollments enable row level security;
drop policy if exists enrollments_own on public.enrollments;
create policy enrollments_own on public.enrollments
  for select using (user_id = auth.uid() or public.is_admin());
grant select on public.enrollments to authenticated;
create index if not exists enrollments_user_idx on public.enrollments (user_id);

create table if not exists public.orders (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users on delete cascade,
  package_id          uuid not null references public.packages on delete cascade,
  amount_inr          integer not null check (amount_inr >= 0),
  status              text not null default 'created' check (status in ('created', 'paid', 'failed')),
  gateway             text not null default 'razorpay',
  gateway_order_id    text unique,
  gateway_payment_id  text,
  created_at          timestamptz not null default now(),
  paid_at             timestamptz
);
alter table public.orders enable row level security;
drop policy if exists orders_own on public.orders;
create policy orders_own on public.orders
  for select using (user_id = auth.uid() or public.is_admin());
grant select on public.orders to authenticated;
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);

/* A Full Mock open to every signed-in student, package or not: the free mock. */
alter table public.mock_tests add column if not exists is_free boolean not null default false;
/* Which exam's series a paper or mock belongs to. Everything so far is ALP. */
alter table public.watch_papers add column if not exists exam text not null default 'alp';
alter table public.mock_tests  add column if not exists exam text not null default 'alp';
/* How the account came to be: issued by the institute, or made by the student. */
alter table public.profiles add column if not exists signup_source text not null default 'institute';
/* The address a self-made account came from, to slow a script making many. */
alter table public.profiles add column if not exists signup_ip text;

-- The ALP packages. Prices and validity are starting values: change them in
-- the admin panel (Packages).
--
-- Every student who was on the portal BEFORE packages existed keeps
-- everything, from the institute. That gift is made ONCE, by the very
-- statement that makes the combo package: on a database where the package is
-- already there (every later run of this file) nobody is given anything.
-- As two separate statements, a later run gave the combo, with no end date,
-- to every student who had signed up since.
with made as (
  insert into public.packages (slug, exam, name, name_hi, kind, price_inr, mrp_inr, validity_days, description, is_published, sort_order)
  values
    ('alp-sectional', 'alp', 'ALP Sectional Tests', 'ALP सेक्शनल टेस्ट', 'sectional', 499, 999, 180,
     'Every practice paper of all 5 tests: Memory, Following Directions, Depth Perception, Power of Observation, Perceptual Speed. Up to 3 attempts per paper. New papers every week.', true, 1),
    ('alp-full', 'alp', 'ALP Full Mock Tests', 'ALP फुल मॉक टेस्ट', 'full', 399, 799, 180,
     'Every Full Mock Test: all 5 tests in one sitting, in the hall''s order, with the real timing and break screens. Scorecard out of 30 and a batch leaderboard.', true, 2),
    ('alp-combo', 'alp', 'ALP Sectional + Full Mock', 'ALP सेक्शनल + फुल मॉक', 'combo', 699, 1499, 180,
     'Everything: all practice papers of the 5 tests and every Full Mock Test, with Today''s plan on the dashboard. The complete preparation for the CBAT.', true, 3)
  on conflict (slug) do nothing
  returning id, slug
)
insert into public.enrollments (user_id, package_id, source, note)
select p.id, m.id, 'institute', 'Kautilya Classes student (before packages)'
from public.profiles p
cross join made m
where p.role = 'student' and m.slug = 'alp-combo'
on conflict (user_id, package_id) do nothing;

-- ---------------------------------------------------------------------------
-- Blog (added later; same as supabase/blog.sql)
-- ---------------------------------------------------------------------------

create table if not exists public.blog_posts (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique,
  title             text not null,
  /* The one-line summary under the title and in search results. */
  excerpt           text not null default '',
  /* Markdown: headings, paragraphs, lists, links, pictures, bold. */
  content           text not null default '',
  cover_image_url   text,
  /* Which exam's readers it is for: alp, asm ... Picks the related articles. */
  exam              text not null default 'alp',
  /* Search-engine title and description; blank = the title and the excerpt. */
  meta_title        text not null default '',
  meta_description  text not null default '',
  keywords          text not null default '',
  /* The packages beside the article, in this order (package slugs). */
  package_slugs     text[] not null default '{}',
  /* The package to push: shown first with a "Recommended" mark and the saving. */
  upsell_slug       text,
  /* Questions and answers at the end, also given to search engines as FAQ. */
  faq               jsonb not null default '[]'::jsonb,
  is_published      boolean not null default false,
  published_at      timestamptz,
  author            text not null default 'Kautilya Classes',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
alter table public.blog_posts enable row level security;
drop policy if exists blog_posts_read on public.blog_posts;
create policy blog_posts_read on public.blog_posts
  for select using (is_published or public.is_admin());
grant select on public.blog_posts to authenticated, anon;
create index if not exists blog_posts_published_idx on public.blog_posts (is_published, published_at desc);

-- ---------------------------------------------------------------------------
-- Coupon codes (added later; same as supabase/coupons.sql)
-- ---------------------------------------------------------------------------

create table if not exists public.coupons (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,
  /* percent: value is 1..100; amount: value is rupees off. */
  kind          text not null check (kind in ('percent', 'amount')),
  value         integer not null check (value > 0),
  /* Null: any package. Else only that package's slug. */
  package_slug  text,
  /* Null: no limit. */
  max_uses      integer check (max_uses is null or max_uses > 0),
  used_count    integer not null default 0,
  expires_at    timestamptz,
  is_active     boolean not null default true,
  note          text not null default '',
  created_at    timestamptz not null default now()
);
alter table public.coupons enable row level security;
/* Codes are checked by the server only; nobody reads the table directly. */

alter table public.orders add column if not exists coupon_code text;
alter table public.orders add column if not exists discount_inr integer not null default 0;

-- ---------------------------------------------------------------------------
-- House Position Test (1a): the questions are pictures — run once in the
-- Supabase SQL editor before adding a part with house pictures.
--
-- A question may carry a picture of its own (the house to find), shown in
-- place of the prompt's text; the part's map stays in image_url, as on
-- every map test. The key-free view and its grant carry the column too.
-- ---------------------------------------------------------------------------
alter table public.watch_questions
  add column if not exists prompt_image text;

drop view if exists public.watch_questions_public;
create view public.watch_questions_public
with (security_invoker = true) as
  select id, paper_id, position, prompt_en, prompt_hi, options, topic, image_url, option_images, prompt_image
  from public.watch_questions;

revoke select on public.watch_questions from anon, authenticated;
grant select (id, paper_id, position, prompt_en, prompt_hi, options, topic, image_url, option_images, prompt_image)
  on public.watch_questions to anon, authenticated;
grant select on public.watch_questions_public to anon, authenticated;
-- ---------------------------------------------------------------------------
-- A note on a student's account, for the team's eyes only — run once in the
-- Supabase SQL editor. Written and read from the student's page in the panel.
-- Kept in its own table rather than on profiles: a student may read their
-- own profile row, and this table has no policy at all, so only the panel
-- (service role) can see it.
-- ---------------------------------------------------------------------------
create table if not exists public.student_notes (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  note        text not null default '',
  updated_at  timestamptz not null default now()
);
alter table public.student_notes enable row level security;
revoke all on public.student_notes from anon, authenticated;
-- ---------------------------------------------------------------------------
-- Attempts per paper, counted by the database — run once in the Supabase
-- SQL editor. The Results page used to fetch every attempt row to count
-- them, and the API answers at most a thousand rows, so past a thousand
-- attempts the later papers showed 0. Until this view exists the page
-- counts by paging, which is right but slower.
-- ---------------------------------------------------------------------------
drop view if exists public.watch_attempt_counts;
create view public.watch_attempt_counts
with (security_invoker = true) as
  select paper_id,
         count(*)::integer as attempts,
         count(distinct user_id)::integer as students
  from public.watch_attempts
  group by paper_id;
revoke select on public.watch_attempt_counts from anon, authenticated;
grant select on public.watch_attempt_counts to service_role;
