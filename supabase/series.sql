-- ---------------------------------------------------------------------------
-- Test series (run once in the Supabase SQL editor, after packages.sql and
-- cbt.sql)
--
-- A test is made once, in its own table: a practice paper (watch_papers), a
-- Full Mock (mock_tests) or a CBT test (cbt_tests). A series is what a
-- student prepares for: RRB ALP Psycho, ALP GDCE Psycho, ALP CBT-2. A
-- series has sections, and a section holds tests placed in it. The same
-- test may sit in many sections, each time with its own name, its own
-- place in the order, free or not, and the day it opens. A package opens
-- sections, of one series or of several.
--
-- Nothing a student sees changes because this is run (their pages may
-- wait while it runs): the pages go on reading the packages' kind and exam
-- until they are moved over. Until then the triggers below carry a new
-- paper, mock, CBT test or package, a free mark and a package's kind over
-- to these tables. series_check() counts where placements, free marks and
-- ticks differ from the old columns; it does not look at a series' status,
-- at opening days or at who would see what. The panel works that out
-- itself (lib/series/move.ts) before any page is moved over.
--
-- Nobody reads these tables from a browser. The server reads them with its
-- own key, after it has checked who is asking: there are no policies.
--
-- Safe to run again: nothing here drops a table or a row, and what the
-- panel has set (names, order, status, free marks, ticks) is left as it
-- is. Run it at a quiet hour: it takes a full lock, for a moment each, on
-- watch_papers, mock_tests, cbt_tests, packages, profiles and
-- cbt_questions, and on this file's own four tables (test_series,
-- series_sections, section_tests, package_sections), and sets no lock
-- timeout, so student pages wait while it runs. A kind of test with no
-- placement left at all is placed afresh.
-- ---------------------------------------------------------------------------

/* The columns of the older files this one leans on; already there on a
   database that has run them. */
alter table public.watch_papers add column if not exists sort_order integer not null default 0;
alter table public.watch_papers add column if not exists mock_only boolean not null default false;
alter table public.watch_papers add column if not exists exam text not null default 'alp';
alter table public.mock_tests add column if not exists is_free boolean not null default false;
alter table public.mock_tests add column if not exists exam text not null default 'alp';

create table if not exists public.test_series (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique,
  name         text not null,
  name_hi      text not null default '',
  /* The heading it is listed under: Psycho test (CBAT), ALP CBT-2, GDCE (departmental). */
  heading      text not null default '',
  /* psycho: the hall's tests, practice papers and Full Mocks. cbt: question-and-option tests. */
  kind         text not null check (kind in ('psycho', 'cbt')),
  /* draft: only the panel sees it. soon: listed as coming. live: open to students. */
  status       text not null default 'draft' check (status in ('draft', 'soon', 'live')),
  /* everyone: any signed-in student sees it. own: only a student holding one of its packages. */
  audience     text not null default 'everyone' check (audience in ('everyone', 'own')),
  note         text not null default '',
  note_hi      text not null default '',
  sort         integer not null default 0,
  /* Put away, not deleted: its tests and every result stay. */
  archived_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.series_sections (
  id           uuid primary key default gen_random_uuid(),
  series_id    uuid not null references public.test_series(id) on delete cascade,
  slug         text not null,
  name         text not null,
  name_hi      text not null default '',
  /* The one kind of test it holds: practice papers, Full Mocks or CBT tests. */
  holds        text not null check (holds in ('paper', 'mock', 'cbt')),
  /* Every test in it is free, the ones added later too. */
  is_free      boolean not null default false,
  sort         integer not null default 0,
  archived_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (series_id, slug)
);
alter table public.series_sections add column if not exists is_free boolean not null default false;
create index if not exists series_sections_series_idx on public.series_sections (series_id, sort);

-- A test placed in a section. Exactly one of the three ids is set; deleting
-- the test takes its placements with it, and nothing else.
create table if not exists public.section_tests (
  id          uuid primary key default gen_random_uuid(),
  section_id  uuid not null references public.series_sections(id) on delete cascade,
  paper_id    uuid references public.watch_papers(id) on delete cascade,
  mock_id     uuid references public.mock_tests(id) on delete cascade,
  cbt_id      uuid references public.cbt_tests(id) on delete cascade,
  /* The name it goes by in this series; blank: the test's own name. */
  title       text not null default '',
  title_hi    text not null default '',
  position    integer not null default 0,
  /* Open to every signed-in student of the series, package or not. */
  is_free     boolean not null default false,
  /* The day it opens here; null: open as soon as it is placed. */
  opens_at    timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint section_tests_one_test check (num_nonnulls(paper_id, mock_id, cbt_id) = 1)
);
create unique index if not exists section_tests_paper_once on public.section_tests (section_id, paper_id) where paper_id is not null;
create unique index if not exists section_tests_mock_once on public.section_tests (section_id, mock_id) where mock_id is not null;
create unique index if not exists section_tests_cbt_once on public.section_tests (section_id, cbt_id) where cbt_id is not null;
create index if not exists section_tests_order_idx on public.section_tests (section_id, position);
create index if not exists section_tests_paper_idx on public.section_tests (paper_id) where paper_id is not null;
create index if not exists section_tests_mock_idx on public.section_tests (mock_id) where mock_id is not null;
create index if not exists section_tests_cbt_idx on public.section_tests (cbt_id) where cbt_id is not null;

-- What a package opens.
create table if not exists public.package_sections (
  package_id  uuid not null references public.packages(id) on delete cascade,
  section_id  uuid not null references public.series_sections(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (package_id, section_id)
);
create index if not exists package_sections_section_idx on public.package_sections (section_id);

alter table public.test_series enable row level security;
alter table public.series_sections enable row level security;
alter table public.section_tests enable row level security;
alter table public.package_sections enable row level security;
/* No policies: with row level security on, that closes the tables to every
   browser. Taking the grants away as well means a policy added by mistake
   later still opens nothing. */
revoke all on public.test_series, public.series_sections, public.section_tests, public.package_sections from anon, authenticated;
grant select, insert, update, delete on public.test_series, public.series_sections, public.section_tests, public.package_sections to service_role;

/* The series a package is sold under; its sections may be of other series too. */
alter table public.packages add column if not exists series_id uuid references public.test_series(id) on delete set null;
/* A package that runs till a day (the exam's, say) instead of for a number of days. */
alter table public.packages add column if not exists valid_till date;
/* custom: a package whose sections are ticked one by one, which the three old kinds cannot say. */
do $$
declare
  c record;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.packages'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%kind%'
  loop
    execute format('alter table public.packages drop constraint %I', c.conname);
  end loop;
end
$$;
alter table public.packages add constraint packages_kind_check check (kind in ('sectional', 'full', 'combo', 'custom'));

/* What a student says they are preparing for (series slugs), and their trade for CBT-2 Part B. */
alter table public.profiles add column if not exists prep_exams text[] not null default '{}';
alter table public.profiles add column if not exists trade text not null default '';
/* The topic a CBT question is on (Percentage, Ohm's law): the review adds up by it. */
alter table public.cbt_questions add column if not exists topic text not null default '';

-- The section a test made the old way goes to: the first section of its
-- exam's series that holds its kind of test.
create or replace function public.series_home_section(p_exam text, p_holds text)
returns uuid
language sql
stable
security definer set search_path = public
as $$
  select s.id
  from public.series_sections s
  join public.test_series t on t.id = s.series_id
  where t.slug = p_exam and s.holds = p_holds and s.archived_at is null
  order by s.sort, s.created_at
  limit 1
$$;

-- The section of ALP CBT-2 a CBT test goes to by its group label: Part B
-- for a label that starts so, Part A for everything else.
create or replace function public.series_cbt_section(p_label text)
returns uuid
language sql
stable
security definer set search_path = public
as $$
  select s.id
  from public.series_sections s
  join public.test_series t on t.id = s.series_id
  where t.slug = 'alp-cbt-2' and s.holds = 'cbt' and s.archived_at is null
  order by (s.slug = case when lower(btrim(coalesce(p_label, ''))) like 'part b%' then 'part-b' else 'part-a' end) desc, s.sort, s.created_at
  limit 1
$$;

-- Puts a test at the end of a section. Already there, or no section: nothing.
create or replace function public.series_place(p_section uuid, p_kind text, p_test uuid, p_free boolean default false)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if p_section is null or p_test is null then return; end if;
  insert into public.section_tests (section_id, paper_id, mock_id, cbt_id, is_free, position)
  values (
    p_section,
    case when p_kind = 'paper' then p_test end,
    case when p_kind = 'mock' then p_test end,
    case when p_kind = 'cbt' then p_test end,
    coalesce(p_free, false),
    coalesce((select max(position) from public.section_tests where section_id = p_section), 0) + 1
  )
  on conflict do nothing;
end
$$;

-- ---------------------------------------------------------------------------
-- The old columns, kept in step. Each trigger carries one old way of saying
-- something over to the tables above; they go when the pages stop writing
-- the old columns. A trigger that fails says so in the log and lets the
-- paper, mock, test or package be saved all the same: series_check() then
-- counts what it left behind.
-- ---------------------------------------------------------------------------

-- A practice paper is offered in its exam's practice section; a paper kept
-- for Full Mocks only is in none.
create or replace function public.series_sync_paper()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  begin
    if tg_op = 'INSERT' then
      if not coalesce(new.mock_only, false) then
        perform public.series_place(public.series_home_section(coalesce(new.exam, 'alp'), 'paper'), 'paper', new.id, false);
      end if;
    elsif new.mock_only is distinct from old.mock_only then
      if coalesce(new.mock_only, false) then
        delete from public.section_tests where paper_id = new.id;
      elsif not exists (select 1 from public.section_tests where paper_id = new.id) then
        perform public.series_place(public.series_home_section(coalesce(new.exam, 'alp'), 'paper'), 'paper', new.id, false);
      end if;
    end if;
  exception when others then
    raise warning 'series_sync_paper: %', sqlerrm;
  end;
  return null;
end
$$;
drop trigger if exists series_sync_paper on public.watch_papers;
create trigger series_sync_paper after insert or update of mock_only on public.watch_papers
  for each row execute function public.series_sync_paper();

-- A Full Mock sits in its exam's Full Mock section, free there when the
-- mock is marked free.
create or replace function public.series_sync_mock()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  begin
    if tg_op = 'INSERT' then
      perform public.series_place(public.series_home_section(coalesce(new.exam, 'alp'), 'mock'), 'mock', new.id, coalesce(new.is_free, false));
    elsif new.is_free is distinct from old.is_free then
      update public.section_tests st
         set is_free = coalesce(new.is_free, false), updated_at = now()
        from public.series_sections s
        join public.test_series t on t.id = s.series_id
       where st.mock_id = new.id and st.section_id = s.id and t.slug = coalesce(new.exam, 'alp');
    end if;
  exception when others then
    raise warning 'series_sync_mock: %', sqlerrm;
  end;
  return null;
end
$$;
drop trigger if exists series_sync_mock on public.mock_tests;
create trigger series_sync_mock after insert or update of is_free on public.mock_tests
  for each row execute function public.series_sync_mock();

-- A CBT test sits in ALP CBT-2, in the part its group label names, free
-- there when its access is free.
create or replace function public.series_sync_cbt()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_to uuid;
  v_from uuid;
begin
  begin
    if tg_op = 'INSERT' then
      perform public.series_place(public.series_cbt_section(new.group_label), 'cbt', new.id, new.access = 'free');
    else
      if new.access is distinct from old.access then
        update public.section_tests st
           set is_free = (new.access = 'free'), updated_at = now()
          from public.series_sections s
          join public.test_series t on t.id = s.series_id
         where st.cbt_id = new.id and st.section_id = s.id and t.slug = 'alp-cbt-2';
      end if;
      -- Moved from one part to the other: only while it still sits where the label put it.
      if new.group_label is distinct from old.group_label then
        v_to := public.series_cbt_section(new.group_label);
        v_from := public.series_cbt_section(old.group_label);
        if v_to is distinct from v_from then
          update public.section_tests st
             set section_id = v_to,
                 position = coalesce((select max(position) from public.section_tests where section_id = v_to), 0) + 1,
                 updated_at = now()
           where st.cbt_id = new.id and st.section_id = v_from
             and not exists (select 1 from public.section_tests x where x.cbt_id = new.id and x.section_id = v_to);
        end if;
      end if;
    end if;
  exception when others then
    raise warning 'series_sync_cbt: %', sqlerrm;
  end;
  return null;
end
$$;
drop trigger if exists series_sync_cbt on public.cbt_tests;
create trigger series_sync_cbt after insert or update of access, group_label on public.cbt_tests
  for each row execute function public.series_sync_cbt();

-- A package of one of the three old kinds opens exactly what its kind
-- says: its exam's practice sections, its Full Mock sections, or both. A
-- custom package is left as it was ticked.
create or replace function public.series_sync_package()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_series uuid;
begin
  begin
    select id into v_series from public.test_series where slug = coalesce(new.exam, 'alp');
    if v_series is not null and (new.series_id is null or (tg_op = 'UPDATE' and new.exam is distinct from old.exam)) then
      update public.packages set series_id = v_series where id = new.id and series_id is distinct from v_series;
    end if;
    if new.kind in ('sectional', 'full', 'combo') then
      delete from public.package_sections where package_id = new.id;
      insert into public.package_sections (package_id, section_id)
      select new.id, s.id
        from public.series_sections s
       where s.series_id = v_series and s.archived_at is null
         and ((s.holds = 'paper' and new.kind in ('sectional', 'combo')) or (s.holds = 'mock' and new.kind in ('full', 'combo')))
      on conflict do nothing;
    end if;
  exception when others then
    raise warning 'series_sync_package: %', sqlerrm;
  end;
  return null;
end
$$;
drop trigger if exists series_sync_package on public.packages;
create trigger series_sync_package after insert or update of kind, exam on public.packages
  for each row execute function public.series_sync_package();

-- ---------------------------------------------------------------------------
-- Where placements, free marks and package ticks differ from the old
-- columns. Every figure but the totals should be 0. A series' status,
-- opening days, who a series is shown to and which packages open the paid
-- CBT tests are not counted here: the panel works those out itself
-- (lib/series/move.ts) and shows both lists before any page is moved over.
-- ---------------------------------------------------------------------------
create or replace function public.series_check()
returns jsonb
language sql
stable
security definer set search_path = public
as $$
  with home as (
    select t.slug as exam, t.id as series_id, s.id as section_id, s.holds, s.is_free as section_free
      from public.test_series t
      join public.series_sections s on s.series_id = t.id
     where s.archived_at is null
  ),
  -- What each package of an old kind opens on the old pages, as sections.
  expected as (
    select p.id as package_id, h.section_id
      from public.packages p
      join home h on h.exam = coalesce(p.exam, 'alp')
     where (h.holds = 'paper' and p.kind in ('sectional', 'combo')) or (h.holds = 'mock' and p.kind in ('full', 'combo'))
  ),
  bad_pkg as (
    select p.id
      from public.packages p
     where p.kind in ('sectional', 'full', 'combo')
       and (
         -- its exam's series has no section of a kind it should open
         (p.kind in ('sectional', 'combo') and not exists (select 1 from home h where h.exam = coalesce(p.exam, 'alp') and h.holds = 'paper'))
         or (p.kind in ('full', 'combo') and not exists (select 1 from home h where h.exam = coalesce(p.exam, 'alp') and h.holds = 'mock'))
         -- a section it should open and does not
         or exists (select 1 from expected e
                     where e.package_id = p.id
                       and not exists (select 1 from public.package_sections ps where ps.package_id = p.id and ps.section_id = e.section_id))
         -- a section it opens and should not
         or exists (select 1 from public.package_sections ps
                     join public.series_sections s on s.id = ps.section_id
                    where ps.package_id = p.id and s.archived_at is null
                      and not exists (select 1 from expected e where e.package_id = p.id and e.section_id = ps.section_id))
       )
  )
  select jsonb_build_object(
    'series', (select count(*) from public.test_series where archived_at is null),
    'sections', (select count(*) from public.series_sections where archived_at is null),
    'placed_papers', (select count(*) from public.section_tests where paper_id is not null),
    'placed_mocks', (select count(*) from public.section_tests where mock_id is not null),
    'placed_cbt', (select count(*) from public.section_tests where cbt_id is not null),
    'packages', (select count(*) from public.packages),
    'active_enrollments', (select count(*) from public.enrollments where expires_at is null or expires_at > now()),
    'papers_missing', (
      select count(*) from public.watch_papers p
       where not coalesce(p.mock_only, false)
         and not exists (select 1 from public.section_tests st join home h on h.section_id = st.section_id
                          where st.paper_id = p.id and h.holds = 'paper' and h.exam = coalesce(p.exam, 'alp'))),
    'papers_extra', (
      select count(*) from public.watch_papers p
       where coalesce(p.mock_only, false) and exists (select 1 from public.section_tests st where st.paper_id = p.id)),
    'papers_free', (
      select count(*) from public.section_tests st join home h on h.section_id = st.section_id
       where st.paper_id is not null and (st.is_free or h.section_free)),
    'mocks_missing', (
      select count(*) from public.mock_tests m
       where not exists (select 1 from public.section_tests st join home h on h.section_id = st.section_id
                          where st.mock_id = m.id and h.holds = 'mock' and h.exam = coalesce(m.exam, 'alp'))),
    'mocks_free_differ', (
      select count(*) from public.mock_tests m
       where exists (select 1 from public.section_tests st join home h on h.section_id = st.section_id
                      where st.mock_id = m.id and h.exam = coalesce(m.exam, 'alp') and (st.is_free or h.section_free) is distinct from coalesce(m.is_free, false))),
    'cbt_missing', (
      select count(*) from public.cbt_tests c
       where not exists (select 1 from public.section_tests st where st.cbt_id = c.id)),
    'cbt_free_differ', (
      select count(*) from public.cbt_tests c
       where exists (select 1 from public.section_tests st join home h on h.section_id = st.section_id
                      where st.cbt_id = c.id and h.exam = 'alp-cbt-2' and (st.is_free or h.section_free) is distinct from (c.access = 'free'))),
    'packages_differ', (select count(*) from bad_pkg),
    'students_differ', (
      select count(distinct e.user_id) from public.enrollments e
       where e.package_id in (select id from bad_pkg) and (e.expires_at is null or e.expires_at > now()))
  )
$$;

-- How many tests each section holds, how many of them free and how many
-- still to open: one read for the panel.
create or replace function public.series_section_counts()
returns table (section_id uuid, tests integer, free integer, later integer)
language sql
stable
security definer set search_path = public
as $$
  select st.section_id,
         count(*)::integer,
         (count(*) filter (where st.is_free))::integer,
         (count(*) filter (where st.opens_at > now()))::integer
    from public.section_tests st
   group by st.section_id
$$;

-- ---------------------------------------------------------------------------
-- The panel's work on a series. Each is one step in the database, so a
-- change is never left half done.
-- ---------------------------------------------------------------------------

/* Goes up when this file gains something the panel needs: the panel asks
   for the file to be run again while the database's number is lower. */
create or replace function public.series_version()
returns integer
language sql
immutable
as $$ select 2 $$;

create or replace function public.series_slug(p_text text)
returns text
language sql
immutable
as $$ select left(btrim(regexp_replace(lower(coalesce(p_text, '')), '[^a-z0-9]+', '-', 'g'), '-'), 56) $$;

-- A package of an old kind opens every practice (or Full Mock) section of
-- its exam: said again whenever that exam's sections change.
create or replace function public.series_refresh_packages(p_exam text)
returns void
language sql
security definer set search_path = public
as $$
  update public.packages set kind = kind where coalesce(exam, 'alp') = p_exam and kind in ('sectional', 'full', 'combo')
$$;

-- A new series, in draft, with the usual sections of its kind. Returns its slug.
create or replace function public.series_create(p_name text, p_name_hi text, p_heading text, p_kind text)
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  v_base text := public.series_slug(p_name);
  v_slug text;
  v_n integer := 1;
  v_id uuid;
begin
  if btrim(coalesce(p_name, '')) = '' then raise exception 'The series needs a name'; end if;
  if p_kind is null or p_kind not in ('psycho', 'cbt') then raise exception 'Choose what kind of series it is'; end if;
  if v_base = '' then v_base := 'series'; end if;
  v_slug := v_base;
  while exists (select 1 from public.test_series where slug = v_slug) loop
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  end loop;
  insert into public.test_series (slug, name, name_hi, heading, kind, status, sort)
  values (v_slug, btrim(p_name), btrim(coalesce(p_name_hi, '')), btrim(coalesce(p_heading, '')), p_kind, 'draft',
          coalesce((select max(sort) from public.test_series), 0) + 1)
  returning id into v_id;
  insert into public.series_sections (series_id, slug, name, name_hi, holds, sort)
  select v_id, v.slug, v.name, v.name_hi, v.holds, v.sort
    from (values
      ('psycho', 'practice', 'Practice Tests', 'प्रैक्टिस टेस्ट', 'paper', 1),
      ('psycho', 'full', 'Full Mock Tests', 'फुल मॉक टेस्ट', 'mock', 2),
      ('cbt', 'part-a', 'Part A', 'भाग A', 'cbt', 1),
      ('cbt', 'part-b', 'Part B', 'भाग B', 'cbt', 2)
    ) as v(kind, slug, name, name_hi, holds, sort)
   where v.kind = p_kind;
  return v_slug;
end
$$;

-- A copy of a series, in draft: its sections and the tests in them, with
-- their names, order and free marks. Opening days and packages are not
-- copied. Returns the copy's slug.
create or replace function public.series_duplicate(p_series uuid, p_name text)
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  v_from public.test_series%rowtype;
  v_base text := public.series_slug(p_name);
  v_slug text;
  v_n integer := 1;
  v_id uuid;
begin
  select * into v_from from public.test_series where id = p_series;
  if not found then raise exception 'That series no longer exists'; end if;
  if btrim(coalesce(p_name, '')) = '' then raise exception 'The copy needs a name'; end if;
  if v_base = '' then v_base := 'series'; end if;
  v_slug := v_base;
  while exists (select 1 from public.test_series where slug = v_slug) loop
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  end loop;
  insert into public.test_series (slug, name, name_hi, heading, kind, status, audience, note, note_hi, sort)
  values (v_slug, btrim(p_name), '', v_from.heading, v_from.kind, 'draft', v_from.audience, v_from.note, v_from.note_hi,
          coalesce((select max(sort) from public.test_series), 0) + 1)
  returning id into v_id;
  insert into public.series_sections (series_id, slug, name, name_hi, holds, is_free, sort)
  select v_id, s.slug, s.name, s.name_hi, s.holds, s.is_free, s.sort
    from public.series_sections s
   where s.series_id = p_series and s.archived_at is null;
  insert into public.section_tests (section_id, paper_id, mock_id, cbt_id, title, title_hi, position, is_free)
  select n.id, st.paper_id, st.mock_id, st.cbt_id, st.title, st.title_hi, st.position, st.is_free
    from public.section_tests st
    join public.series_sections o on o.id = st.section_id and o.series_id = p_series and o.archived_at is null
    join public.series_sections n on n.series_id = v_id and n.slug = o.slug;
  return v_slug;
end
$$;

-- One place up or down in the list. Series are listed under their headings,
-- so a series swaps with its neighbour under the same heading; at the edge
-- of its heading, the whole heading moves past the next one.
create or replace function public.series_move(p_id uuid, p_dir integer)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_head text;
  v_heads text[];
  v_members uuid[];
  v_at integer;
  v_h integer;
  v_step integer := sign(coalesce(p_dir, 0))::integer;
begin
  select coalesce(heading, '') into v_head from public.test_series where id = p_id and archived_at is null;
  if not found then raise exception 'That series no longer exists'; end if;
  -- the headings, in the order of the first series of each
  select array_agg(h order by first_at) into v_heads
    from (select h, min(rn) as first_at
            from (select coalesce(heading, '') as h, row_number() over (order by sort, created_at, id) as rn
                    from public.test_series where archived_at is null) x
           group by h) y;
  select array_agg(id order by sort, created_at, id) into v_members
    from public.test_series where archived_at is null and coalesce(heading, '') = v_head;
  v_at := array_position(v_members, p_id);
  v_h := array_position(v_heads, v_head);
  if v_step <> 0 then
    if v_at + v_step between 1 and cardinality(v_members) then
      v_members[v_at] := v_members[v_at + v_step];
      v_members[v_at + v_step] := p_id;
    elsif v_h + v_step between 1 and cardinality(v_heads) then
      v_heads[v_h] := v_heads[v_h + v_step];
      v_heads[v_h + v_step] := v_head;
    end if;
  end if;
  -- number them all afresh: heading by heading, each heading's series in order
  update public.test_series t set sort = o.ord, updated_at = now()
    from (select s.id,
                 row_number() over (order by array_position(v_heads, coalesce(s.heading, '')),
                                             coalesce(array_position(v_members, s.id), 0), s.sort, s.created_at, s.id)::integer as ord
            from public.test_series s where s.archived_at is null) o
   where t.id = o.id and t.sort is distinct from o.ord;
end
$$;

-- A new section at the end of a series. Returns its id.
create or replace function public.series_section_add(p_series uuid, p_name text, p_name_hi text, p_holds text)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_kind text;
  v_exam text;
  v_base text := public.series_slug(p_name);
  v_slug text;
  v_n integer := 1;
  v_id uuid;
begin
  select kind, slug into v_kind, v_exam from public.test_series where id = p_series;
  if v_kind is null then raise exception 'That series no longer exists'; end if;
  if btrim(coalesce(p_name, '')) = '' then raise exception 'The section needs a name'; end if;
  if p_holds is null or (v_kind = 'psycho' and p_holds not in ('paper', 'mock')) or (v_kind = 'cbt' and p_holds <> 'cbt') then
    raise exception 'This series cannot hold that kind of test';
  end if;
  if v_base = '' then v_base := 'section'; end if;
  v_slug := v_base;
  while exists (select 1 from public.series_sections where series_id = p_series and slug = v_slug) loop
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  end loop;
  insert into public.series_sections (series_id, slug, name, name_hi, holds, sort)
  values (p_series, v_slug, btrim(p_name), btrim(coalesce(p_name_hi, '')), p_holds,
          coalesce((select max(sort) from public.series_sections where series_id = p_series), 0) + 1)
  returning id into v_id;
  perform public.series_refresh_packages(v_exam);
  return v_id;
end
$$;

-- Puts a section away, or brings it back. Its tests stay in it.
create or replace function public.series_section_archive(p_id uuid, p_on boolean)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_exam text;
begin
  update public.series_sections s
     set archived_at = case when coalesce(p_on, true) then coalesce(s.archived_at, now()) end, updated_at = now()
   where s.id = p_id
  returning (select t.slug from public.test_series t where t.id = s.series_id) into v_exam;
  if not found then raise exception 'That section no longer exists'; end if;
  perform public.series_refresh_packages(v_exam);
end
$$;

-- Moves a section one place up (-1) or down (+1) in its series.
create or replace function public.series_section_move(p_id uuid, p_dir integer)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_series uuid;
  v_ids uuid[];
  v_at integer;
  v_to integer;
begin
  select series_id into v_series from public.series_sections where id = p_id;
  if v_series is null then raise exception 'That section no longer exists'; end if;
  select array_agg(id order by sort, created_at, id) into v_ids from public.series_sections where series_id = v_series and archived_at is null;
  v_at := array_position(v_ids, p_id);
  if v_at is null then return; end if;
  v_to := v_at + sign(coalesce(p_dir, 0))::integer;
  if v_to >= 1 and v_to <= cardinality(v_ids) then
    v_ids[v_at] := v_ids[v_to];
    v_ids[v_to] := p_id;
  end if;
  update public.series_sections s set sort = o.ord, updated_at = now()
    from unnest(v_ids) with ordinality o(id, ord)
   where s.id = o.id and s.sort is distinct from o.ord;
end
$$;

-- Places tests at the end of a section, in the order given. A test of the
-- wrong kind, one already there, and a paper kept for Full Mocks only are
-- passed over. Returns how many were placed.
create or replace function public.series_add_tests(p_section uuid, p_tests uuid[])
returns integer
language plpgsql
security definer set search_path = public
as $$
declare
  v_holds text;
  v_exam text;
  v_max integer;
  v_count integer;
begin
  select s.holds, t.slug into v_holds, v_exam
    from public.series_sections s join public.test_series t on t.id = s.series_id
   where s.id = p_section;
  if v_holds is null then raise exception 'That section no longer exists'; end if;
  select coalesce(max(position), 0) into v_max from public.section_tests where section_id = p_section;
  with wanted as (
    select w.id, min(w.ord) as ord from unnest(p_tests) with ordinality w(id, ord) group by w.id
  ),
  fit as (
    select w.id, row_number() over (order by w.ord) as rn
      from wanted w
     where case v_holds
             when 'paper' then exists (select 1 from public.watch_papers p where p.id = w.id and not coalesce(p.mock_only, false))
             when 'mock' then exists (select 1 from public.mock_tests m where m.id = w.id)
             else exists (select 1 from public.cbt_tests c where c.id = w.id)
           end
       and not exists (
             select 1 from public.section_tests st
              where st.section_id = p_section
                and w.id = case v_holds when 'paper' then st.paper_id when 'mock' then st.mock_id else st.cbt_id end)
  ),
  placed as (
    insert into public.section_tests (section_id, paper_id, mock_id, cbt_id, position, is_free)
    select p_section,
           case when v_holds = 'paper' then f.id end,
           case when v_holds = 'mock' then f.id end,
           case when v_holds = 'cbt' then f.id end,
           v_max + f.rn,
           /* Under the series the old pages list it in, it starts with the mark it carries there. */
           case v_holds
             when 'mock' then coalesce((select m.is_free from public.mock_tests m where m.id = f.id and coalesce(m.exam, 'alp') = v_exam), false)
             when 'cbt' then v_exam = 'alp-cbt-2' and coalesce((select c.access = 'free' from public.cbt_tests c where c.id = f.id), false)
             else false
           end
      from fit f
    returning 1
  )
  select count(*) into v_count from placed;
  return v_count;
end
$$;

-- Takes tests out of their section. The tests themselves, and every result, stay.
create or replace function public.series_remove_tests(p_ids uuid[])
returns integer
language plpgsql
security definer set search_path = public
as $$
declare
  v_count integer;
begin
  delete from public.section_tests where id = any(p_ids);
  get diagnostics v_count = row_count;
  return v_count;
end
$$;

-- Moves a test to a place in its section (1 is the top), and numbers the
-- section 1, 2, 3 again.
create or replace function public.series_test_move(p_id uuid, p_to integer)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_section uuid;
  v_ids uuid[];
  v_n integer;
  v_to integer;
begin
  select section_id into v_section from public.section_tests where id = p_id;
  if v_section is null then raise exception 'That test is no longer in the section'; end if;
  select coalesce(array_agg(id order by position, created_at, id), '{}') into v_ids
    from public.section_tests where section_id = v_section and id <> p_id;
  v_n := cardinality(v_ids) + 1;
  v_to := greatest(1, least(v_n, coalesce(p_to, v_n)));
  v_ids := v_ids[1:v_to - 1] || p_id || v_ids[v_to:];
  update public.section_tests st set position = o.ord, updated_at = now()
    from unnest(v_ids) with ordinality o(id, ord)
   where st.id = o.id and st.position is distinct from o.ord;
end
$$;

-- Puts several tests of one section at the places typed for them, in one
-- go: p_to[i] is the place of p_ids[i]. The tests not named keep their order
-- and close up around them. Returns how many were placed.
create or replace function public.series_tests_place(p_ids uuid[], p_to integer[])
returns integer
language plpgsql
security definer set search_path = public
as $$
declare
  v_section uuid;
  v_order uuid[];
  v_id uuid;
  v_at integer;
  v_moved integer := 0;
begin
  if coalesce(cardinality(p_ids), 0) = 0 then return 0; end if;
  if cardinality(p_ids) <> coalesce(cardinality(p_to), 0) then raise exception 'Each test needs a place'; end if;
  select section_id into v_section from public.section_tests where id = p_ids[1];
  if v_section is null then raise exception 'That test is no longer in the section'; end if;
  select coalesce(array_agg(id order by position, created_at, id), '{}') into v_order
    from public.section_tests where section_id = v_section and id <> all (p_ids);
  -- each goes in at its place, the lowest place first; two given the same
  -- place keep the order they were named in; a test named twice counts once
  for v_id, v_at in
    select m.id, m.at
      from (select distinct on (u.id) u.id, u.at, u.n
              from unnest(p_ids, p_to) with ordinality as u(id, at, n)
              join public.section_tests st on st.id = u.id and st.section_id = v_section
             order by u.id, u.n) m
     order by m.at nulls last, m.n desc
  loop
    v_at := greatest(1, least(coalesce(v_at, cardinality(v_order) + 1), cardinality(v_order) + 1));
    v_order := v_order[1:v_at - 1] || v_id || v_order[v_at:];
    v_moved := v_moved + 1;
  end loop;
  update public.section_tests st set position = o.ord, updated_at = now()
    from unnest(v_order) with ordinality o(id, ord)
   where st.id = o.id and st.position is distinct from o.ord;
  return v_moved;
end
$$;

-- Marks placed tests free, or not. The mock's and the CBT test's own mark,
-- which the old pages read, follows for the series they list it under.
create or replace function public.series_set_free(p_ids uuid[], p_free boolean)
returns integer
language plpgsql
security definer set search_path = public
as $$
declare
  v_free boolean := coalesce(p_free, false);
  v_count integer;
begin
  update public.section_tests set is_free = v_free, updated_at = now() where id = any(p_ids) and is_free is distinct from v_free;
  get diagnostics v_count = row_count;
  update public.mock_tests m set is_free = v_free
    from public.section_tests st
    join public.series_sections s on s.id = st.section_id
    join public.test_series t on t.id = s.series_id
   where st.id = any(p_ids) and st.mock_id = m.id and t.slug = coalesce(m.exam, 'alp') and m.is_free is distinct from v_free;
  update public.cbt_tests c set access = case when v_free then 'free' else 'paid' end
    from public.section_tests st
    join public.series_sections s on s.id = st.section_id
    join public.test_series t on t.id = s.series_id
   where st.id = any(p_ids) and st.cbt_id = c.id and t.slug = 'alp-cbt-2'
     and c.access is distinct from (case when v_free then 'free' else 'paid' end);
  return v_count;
end
$$;

-- The day placed tests open; null: open now.
create or replace function public.series_set_opens(p_ids uuid[], p_at timestamptz)
returns integer
language plpgsql
security definer set search_path = public
as $$
declare
  v_count integer;
begin
  update public.section_tests set opens_at = p_at, updated_at = now() where id = any(p_ids) and opens_at is distinct from p_at;
  get diagnostics v_count = row_count;
  return v_count;
end
$$;

-- What a package opens, said as sections. A choice the old kinds can say
-- (all the practice sections of its own series, all its Full Mock sections,
-- or both, and nothing else) keeps the package on that kind, so the old
-- pages go on reading it; any other choice makes it custom. Returns the kind.
create or replace function public.series_package_sections(p_package uuid, p_sections uuid[])
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  v_exam text;
  v_want uuid[];
  v_paper uuid[];
  v_mock uuid[];
  v_kind text := 'custom';
begin
  select coalesce(exam, 'alp') into v_exam from public.packages where id = p_package;
  if v_exam is null then raise exception 'That package no longer exists'; end if;
  select coalesce(array_agg(distinct s.id order by s.id), '{}') into v_want
    from public.series_sections s where s.id = any(coalesce(p_sections, '{}'));
  select coalesce(array_agg(s.id order by s.id) filter (where s.holds = 'paper'), '{}'),
         coalesce(array_agg(s.id order by s.id) filter (where s.holds = 'mock'), '{}')
    into v_paper, v_mock
    from public.series_sections s join public.test_series t on t.id = s.series_id
   where t.slug = v_exam and s.archived_at is null;
  if cardinality(v_paper) > 0 and v_want = v_paper then
    v_kind := 'sectional';
  elsif cardinality(v_mock) > 0 and v_want = v_mock then
    v_kind := 'full';
  elsif cardinality(v_paper) > 0 and cardinality(v_mock) > 0
        and v_want = (select array_agg(x order by x) from unnest(v_paper || v_mock) as u(x)) then
    v_kind := 'combo';
  end if;
  -- An old kind: the package's own trigger ticks its sections. Custom: ticked here.
  update public.packages set kind = v_kind, updated_at = now() where id = p_package;
  if v_kind = 'custom' then
    delete from public.package_sections where package_id = p_package;
    insert into public.package_sections (package_id, section_id) select p_package, x from unnest(v_want) as u(x);
  end if;
  return v_kind;
end
$$;

revoke all on function public.series_home_section(text, text) from public, anon, authenticated;
revoke all on function public.series_cbt_section(text) from public, anon, authenticated;
revoke all on function public.series_place(uuid, text, uuid, boolean) from public, anon, authenticated;
revoke all on function public.series_check() from public, anon, authenticated;
revoke all on function public.series_section_counts() from public, anon, authenticated;
revoke all on function public.series_sync_paper() from public, anon, authenticated;
revoke all on function public.series_sync_mock() from public, anon, authenticated;
revoke all on function public.series_sync_cbt() from public, anon, authenticated;
revoke all on function public.series_sync_package() from public, anon, authenticated;
revoke all on function public.series_version() from public, anon, authenticated;
revoke all on function public.series_slug(text) from public, anon, authenticated;
revoke all on function public.series_refresh_packages(text) from public, anon, authenticated;
revoke all on function public.series_create(text, text, text, text) from public, anon, authenticated;
revoke all on function public.series_duplicate(uuid, text) from public, anon, authenticated;
revoke all on function public.series_move(uuid, integer) from public, anon, authenticated;
revoke all on function public.series_section_add(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.series_section_archive(uuid, boolean) from public, anon, authenticated;
revoke all on function public.series_section_move(uuid, integer) from public, anon, authenticated;
revoke all on function public.series_add_tests(uuid, uuid[]) from public, anon, authenticated;
revoke all on function public.series_remove_tests(uuid[]) from public, anon, authenticated;
revoke all on function public.series_test_move(uuid, integer) from public, anon, authenticated;
revoke all on function public.series_tests_place(uuid[], integer[]) from public, anon, authenticated;
revoke all on function public.series_set_free(uuid[], boolean) from public, anon, authenticated;
revoke all on function public.series_set_opens(uuid[], timestamptz) from public, anon, authenticated;
revoke all on function public.series_package_sections(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.series_home_section(text, text) to service_role;
grant execute on function public.series_cbt_section(text) to service_role;
grant execute on function public.series_place(uuid, text, uuid, boolean) to service_role;
grant execute on function public.series_check() to service_role;
grant execute on function public.series_section_counts() to service_role;
grant execute on function public.series_version() to service_role;
grant execute on function public.series_slug(text) to service_role;
grant execute on function public.series_refresh_packages(text) to service_role;
grant execute on function public.series_create(text, text, text, text) to service_role;
grant execute on function public.series_duplicate(uuid, text) to service_role;
grant execute on function public.series_move(uuid, integer) to service_role;
grant execute on function public.series_section_add(uuid, text, text, text) to service_role;
grant execute on function public.series_section_archive(uuid, boolean) to service_role;
grant execute on function public.series_section_move(uuid, integer) to service_role;
grant execute on function public.series_add_tests(uuid, uuid[]) to service_role;
grant execute on function public.series_remove_tests(uuid[]) to service_role;
grant execute on function public.series_test_move(uuid, integer) to service_role;
grant execute on function public.series_tests_place(uuid[], integer[]) to service_role;
grant execute on function public.series_set_free(uuid[], boolean) to service_role;
grant execute on function public.series_set_opens(uuid[], timestamptz) to service_role;
grant execute on function public.series_package_sections(uuid, uuid[]) to service_role;

-- ---------------------------------------------------------------------------
-- The series the portal has today, and where everything already made goes.
-- ---------------------------------------------------------------------------
insert into public.test_series (slug, name, name_hi, heading, kind, status, sort)
values
  ('alp', 'RRB ALP Psycho Test', 'असिस्टेंट लोको पायलट', 'Psycho test (CBAT)', 'psycho', 'live', 1),
  ('asm', 'Station Master & Traffic Assistant', 'स्टेशन मास्टर · ट्रैफिक असिस्टेंट', 'Psycho test (CBAT)', 'psycho', 'soon', 2),
  ('section-controller', 'Section Controller', 'सेक्शन कंट्रोलर', 'Psycho test (CBAT)', 'psycho', 'soon', 3),
  ('train-operator', 'Metro Train Operator & Station Controller', 'मेट्रो ट्रेन ऑपरेटर · स्टेशन कंट्रोलर', 'Psycho test (CBAT)', 'psycho', 'soon', 4),
  ('alp-cbt-2', 'ALP CBT-2', 'ALP CBT-2', 'ALP CBT-2', 'cbt', 'soon', 5)
on conflict (slug) do nothing;

insert into public.series_sections (series_id, slug, name, name_hi, holds, sort)
select t.id, v.slug, v.name, v.name_hi, v.holds, v.sort
  from public.test_series t
  join (values
    ('psycho', 'practice', 'Practice Tests', 'प्रैक्टिस टेस्ट', 'paper', 1),
    ('psycho', 'full', 'Full Mock Tests', 'फुल मॉक टेस्ट', 'mock', 2),
    ('cbt', 'part-a', 'Part A', 'भाग A', 'cbt', 1),
    ('cbt', 'part-b', 'Part B', 'भाग B', 'cbt', 2)
  ) as v(kind, slug, name, name_hi, holds, sort) on v.kind = t.kind
 where t.slug in ('alp', 'asm', 'section-controller', 'train-operator', 'alp-cbt-2')
on conflict (series_id, slug) do nothing;

-- Every test made so far goes where the old pages offer it, in the order
-- they show it. Each kind is placed only while no test of that kind is
-- placed anywhere: on a later run a test taken out of its section by hand
-- stays out, unless every test of its kind has been taken out, when all of
-- that kind are placed again.
do $$
begin
  if not exists (select 1 from public.section_tests where paper_id is not null) then
    insert into public.section_tests (section_id, paper_id, position)
    select h.section_id, p.id, row_number() over (partition by h.section_id order by p.category, p.sort_order, p.created_at)
      from public.watch_papers p
      cross join lateral (select public.series_home_section(coalesce(p.exam, 'alp'), 'paper') as section_id) h
     where not coalesce(p.mock_only, false) and h.section_id is not null;
  end if;
  if not exists (select 1 from public.section_tests where mock_id is not null) then
    insert into public.section_tests (section_id, mock_id, is_free, position)
    select h.section_id, m.id, coalesce(m.is_free, false), row_number() over (partition by h.section_id order by m.sort_order, m.created_at desc)
      from public.mock_tests m
      cross join lateral (select public.series_home_section(coalesce(m.exam, 'alp'), 'mock') as section_id) h
     where h.section_id is not null;
  end if;
  if not exists (select 1 from public.section_tests where cbt_id is not null) then
    insert into public.section_tests (section_id, cbt_id, is_free, position)
    select h.section_id, c.id, c.access = 'free', row_number() over (partition by h.section_id order by c.sort, c.title_en)
      from public.cbt_tests c
      cross join lateral (select public.series_cbt_section(c.group_label) as section_id) h
     where h.section_id is not null;
  end if;
end
$$;

-- The packages: each opens what its kind says, through the same trigger
-- that keeps it so from here on. Only packages that open nothing yet.
update public.packages p set kind = p.kind
 where not exists (select 1 from public.package_sections ps where ps.package_id = p.id);

select public.series_check() as series_check;
