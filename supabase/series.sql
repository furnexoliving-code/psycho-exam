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
-- Nothing a student sees changes when this is run: the pages go on reading
-- the packages' kind and exam until they are moved over. Until then the
-- triggers below keep these tables in step with the old columns, so the
-- two always say the same thing, and series_check() counts where they do
-- not.
--
-- Nobody reads these tables from a browser. The server reads them with its
-- own key, after it has checked who is asking: there are no policies.
--
-- Safe to run again: nothing here drops a table or a row.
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
-- Where the old way and these tables disagree. Every figure but the totals
-- should be 0; the panel shows them before any page is moved over.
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

revoke all on function public.series_home_section(text, text) from public, anon, authenticated;
revoke all on function public.series_cbt_section(text) from public, anon, authenticated;
revoke all on function public.series_place(uuid, text, uuid, boolean) from public, anon, authenticated;
revoke all on function public.series_check() from public, anon, authenticated;
revoke all on function public.series_section_counts() from public, anon, authenticated;
revoke all on function public.series_sync_paper() from public, anon, authenticated;
revoke all on function public.series_sync_mock() from public, anon, authenticated;
revoke all on function public.series_sync_cbt() from public, anon, authenticated;
revoke all on function public.series_sync_package() from public, anon, authenticated;
grant execute on function public.series_home_section(text, text) to service_role;
grant execute on function public.series_cbt_section(text) to service_role;
grant execute on function public.series_place(uuid, text, uuid, boolean) to service_role;
grant execute on function public.series_check() to service_role;
grant execute on function public.series_section_counts() to service_role;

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
-- they show it. Each kind is placed once: on a later run, a test taken out
-- of its section by hand stays out.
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
