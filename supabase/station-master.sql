-- ---------------------------------------------------------------------------
-- Station Master & Traffic Assistant psycho test (CBAT): five new kinds of
-- paper on the tables the ALP papers already use.
--
-- HOW TO RUN: Supabase -> SQL Editor -> paste the WHOLE file -> Run. Once, at
-- a quiet hour, with the editor's role left at "postgres" (its usual one).
--
-- WHEN IT WORKED the editor shows its usual line of success ("Success. No
-- rows returned") and nothing else. To be sure, run this one line next; it
-- answers 1:
--     select public.station_master_version();
--
-- IF IT STOPS, nothing was changed, whatever the message says:
--   * "canceling statement due to lock timeout": the tables were busy. Run
--     the file again a minute later.
--   * a sentence that begins "Station Master:": it says what is not as
--     expected and what to do next.
--   * anything else: show the message to the developer.
-- It is safe to run again: every step looks at what is there first, and the
-- whole file is one statement, so it does everything or nothing.
--
-- WHAT IT DOES
--   1. allows five more values of watch_papers.category (every ALP kind
--      stays); beside them, any kind written as exam, underscore, name is
--      allowed, so that a later exam needs no step here for its kinds;
--   2. ties a kind to its exam: a Station Master kind (asm_...) belongs to
--      exam = 'asm', and exam 'asm' holds only such kinds; the kind of a
--      later exam belongs to the exam its name begins with;
--   3. adds watch_papers.kind_settings (public settings of a kind of paper),
--           watch_questions.stimulus   (what a question shows, as data),
--           watch_questions.scoring    (server only: optional Personality key);
--   4. makes sure a student still cannot read a key column;
--   5. creates station_master_version(), which the portal asks to learn that
--      this file has been run. Created last, so "ready" is never said early.
--
-- WHAT IT DOES NOT DO: it changes no existing row, view, policy, function or
-- trigger. An ALP paper is read and marked exactly as before.
--
-- WHILE IT RUNS it holds watch_questions and watch_papers closed to everyone
-- else: a fraction of a second on tables of the portal's size. A page that
-- reads a paper in that moment waits and then goes on.
--
-- Like the older files of this folder it opens no transaction of its own.
-- Everything below is ONE statement, and one statement is all-or-nothing by
-- itself, in the SQL editor and under psql alike: when a step fails, the
-- steps before it are taken back and every lock is given back at once.
-- ---------------------------------------------------------------------------
do $station_master$
declare
  -- How a kind of any exam other than ALP is written: the exam, one
  -- underscore, a name (asm_intelligence). No ALP kind holds an underscore.
  v_form constant text := '^[a-z][a-z0-9-]*_[a-z0-9][a-z0-9_-]*$';
  v_bad  integer;
  v_wait integer;
  v_until timestamptz;
  v_def  text;
  v_ids  text[];
  v_role text;
  v_col  text;
begin
  -- Wait at most 8 seconds for anything that is busy, then give up. The
  -- setting is local to this one statement: it ends with it and cannot stay
  -- behind on the connection.
  perform set_config('lock_timeout', '8s', true);

  -- 0. The database must be the portal's own, in its present form. ----------
  if to_regclass('public.watch_papers') is null
     or to_regclass('public.watch_questions') is null
     or to_regclass('public.mock_tests') is null then
    raise exception 'Station Master: the psycho test tables are not in this database. Is the right Supabase project open? A new project needs supabase/schema.sql and then supabase/watch-table-schema.sql first. Nothing was changed.';
  end if;

  -- Only the owner of a table may change it. Asked here, in plain words,
  -- before anything else: to any other role the checks below would give a
  -- wrong answer, because such a role is not shown the columns.
  if exists (select 1 from pg_class c
              where c.oid in (to_regclass('public.watch_papers'), to_regclass('public.watch_questions'), to_regclass('public.mock_tests'))
                and not pg_has_role(c.relowner, 'USAGE')) then
    raise exception 'Station Master: the role that runs this file does not own the psycho test tables, so it may not change them. Nothing was changed. In the Supabase SQL editor, set the role back to "postgres" and run the file again. If the role was "postgres", show this message to the developer.';
  end if;

  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'watch_papers' and column_name = 'category')
     or not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'watch_papers' and column_name = 'exam')
     or not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'mock_tests' and column_name = 'exam') then
    raise exception 'Station Master: the columns "category" and "exam" are not all here, so this database is not in the portal''s present form. Nothing was changed. Show this message to the developer.';
  end if;

  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'watch_questions'
                    and column_name = 'answer' and data_type = 'jsonb') then
    raise exception 'Station Master: watch_questions.answer is not of type jsonb, so this database is not in the portal''s present form. Nothing was changed. Show this message to the developer.';
  end if;

  -- Not an error: papers can be made and previewed without the series.
  if to_regclass('public.test_series') is null then
    raise notice 'Station Master: the test series tables are not here yet. Papers will not be filed into a series until supabase/series.sql has been run.';
  elsif not exists (select 1 from public.test_series where slug = 'asm') then
    raise notice 'Station Master: the test series "asm" is not here yet. Papers will not be filed into a series until supabase/series.sql has been run.';
  end if;

  -- The two tables are closed here, both together, before anything is read
  -- from them or changed. The portal has statements that take the questions
  -- first and the papers second (a read of the questions asks the papers
  -- which are published; a new question asks whether its paper exists), and
  -- one that takes them the other way round (deleting a paper takes its
  -- questions with it). Whichever table this file took first, it could come
  -- to hold one table while such a statement holds the other, each waiting
  -- for the other, and Postgres would cancel one of the two.
  -- So the file never waits long: for each table a quarter of the time
  -- after which Postgres looks for such a knot (a quarter of a second on a
  -- usual server). When that is not enough it lets go of both, lets everybody
  -- pass, and tries again, for 8 seconds in all. A page that reads a paper
  -- meanwhile waits a moment, never the 8 seconds. When the 8 seconds are
  -- over, the file stops with the words of Postgres: "canceling statement
  -- due to lock timeout".
  v_wait := coalesce((select greatest(1, least(1000, s.setting::integer / 4))
                        from pg_settings s
                       where s.name = 'deadlock_timeout'), 250);
  v_until := clock_timestamp() + interval '8 seconds';
  loop
    begin
      perform set_config('lock_timeout', v_wait || 'ms', true);
      lock table public.watch_questions in access exclusive mode;
      lock table public.watch_papers in access exclusive mode;
      exit;
    exception when lock_not_available then
      -- Both tables are free again here: what this try had taken was given
      -- back when it failed.
      if clock_timestamp() >= v_until then
        raise;
      end if;
      perform pg_sleep(0.1);
    end;
  end loop;
  perform set_config('lock_timeout', '8s', true);

  -- No paper may already stand on the wrong side of the rule added in step 2
  -- (either of its two parts). Counted with the table closed, so that no
  -- paper can slip in between this count and the rule.
  select count(*) into v_bad
    from public.watch_papers
   where not (
           (position('_' in coalesce(category, '')) = 0
            or coalesce(exam, 'alp') = split_part(category, '_', 1))
           and ((left(coalesce(category, ''), 4) = 'asm_') = (coalesce(exam, 'alp') = 'asm'))
         );
  if v_bad > 0 then
    raise exception 'Station Master: % paper(s) are marked exam "asm" without being a Station Master kind, or the other way round. Nothing was changed. Show this message to the developer.', v_bad;
  end if;

  -- 1. The kinds a paper may be: everything allowed or in use today, plus the
  --    five new ones. The list only ever grows, so this step cannot refuse a
  --    paper that exists and cannot take a kind away. Beside the list, any
  --    kind written as exam, underscore, name is allowed: a later exam then
  --    needs no step in the database for its kinds (step 2 ties each such
  --    kind to its exam).
  select pg_get_constraintdef(c.oid) into v_def
    from pg_constraint c
   where c.conrelid = 'public.watch_papers'::regclass
     and c.conname = 'watch_papers_category_ck';

  -- From the second run on, the rule in force also holds the form of a
  -- later exam's kind, between quotes like a kind. It is not a kind: it is
  -- cut out before the quoted words are read.
  v_def := regexp_replace(coalesce(v_def, ''), '~[[:space:]]*''[^'']*''', '', 'g');

  select array_agg(s.x) into v_ids
    from (
      select r.parts[1] as x
        from regexp_matches(v_def, '''([^'']+)''', 'g') as r(parts)
      union
      select category from public.watch_papers where category is not null
      union
      select unnest(array[
        'watch', 'letter', 'number', 'figure', 'memory', 'depth', 'observation',
        'yesno', 'find6', 'find9', 'octagonal', 'circle', 'brick', 'similarity',
        'similarity2', 'house', 'fignum', 'railway', 'figfig', 'vehicle', 'signal',
        'letter2', 'figure2'])
      union
      select unnest(array[
        'asm_intelligence', 'asm_attention', 'asm_spatial', 'asm_ordering',
        'asm_personality'])
    ) s;

  alter table public.watch_papers drop constraint if exists watch_papers_category_ck;
  execute format(
    'alter table public.watch_papers add constraint watch_papers_category_ck check (category in (%s) or category ~ %L)',
    (select string_agg(quote_literal(u.x), ', ' order by u.x collate "C") from unnest(v_ids) as u(x)),
    v_form);

  -- 2. The tie between a kind and its exam. Two parts, and both must hold.
  --    First: a kind written with an underscore belongs to the exam named
  --    before its first underscore. Second: a Station Master kind belongs to
  --    the exam 'asm', and only such a kind does. The portal writes
  --    exam = 'asm' when it makes such a paper; this line makes a slip
  --    impossible in either direction. An ALP kind holds no underscore, so
  --    for ALP nothing is new.
  alter table public.watch_papers drop constraint if exists watch_papers_exam_kind_ck;
  alter table public.watch_papers
    add constraint watch_papers_exam_kind_ck
    check (
      (position('_' in coalesce(category, '')) = 0
       or coalesce(exam, 'alp') = split_part(category, '_', 1))
      and ((left(coalesce(category, ''), 4) = 'asm_') = (coalesce(exam, 'alp') = 'asm'))
    );

  -- 3. The new columns. Adding them rewrites no row: a column that is null,
  --    and a column with a fixed default, are a change of the catalogue only.
  --    "series" is the same column watch-table-schema.sql adds; it is named
  --    here so that this file is enough on a database where that step was
  --    skipped.
  alter table public.watch_papers
    add column if not exists series text,
    add column if not exists kind_settings jsonb not null default '{}'::jsonb;

  alter table public.watch_questions
    add column if not exists stimulus jsonb,
    add column if not exists scoring  jsonb;

  comment on column public.watch_papers.kind_settings is
    'Public settings that belong to the kind of paper (Station Master: Table 1 of the Information Ordering Test, the practice switches). Never a key: any signed-in account may read the row of a published paper.';
  comment on column public.watch_questions.stimulus is
    'What a question of a hall paper shows, as data (digits and cells, boxes and marks, the ends of a route, the choices of a statement). Not granted to anon or authenticated and not in watch_questions_public: only the server reads it.';
  comment on column public.watch_questions.scoring is
    'Server only. An optional scoring key for a question that has no right answer (Personality). Never sent to a browser.';

  alter table public.watch_papers drop constraint if exists watch_papers_kind_settings_ck;
  alter table public.watch_papers
    add constraint watch_papers_kind_settings_ck
    check (jsonb_typeof(kind_settings) = 'object' and octet_length(kind_settings::text) <= 8000);

  alter table public.watch_questions drop constraint if exists watch_questions_stimulus_ck;
  alter table public.watch_questions
    add constraint watch_questions_stimulus_ck
    check (stimulus is null or (jsonb_typeof(stimulus) = 'object' and octet_length(stimulus::text) <= 20000));

  alter table public.watch_questions drop constraint if exists watch_questions_scoring_ck;
  alter table public.watch_questions
    add constraint watch_questions_scoring_ck
    check (scoring is null or (jsonb_typeof(scoring) = 'object' and octet_length(scoring::text) <= 2000));

  -- 4. The key must stay out of a student's reach. A student's account holds
  --    SELECT on ten named columns of watch_questions and on nothing else, so
  --    the two new columns are closed to it from the start. The revoke is a
  --    no-op on a database in order. If any key column can be read after it,
  --    the file stops here and changes nothing. The small file it names
  --    makes the student's view anew, takes SELECT on the table away from the
  --    two roles and gives the ten columns back, and does nothing else. A
  --    right given to everybody, or to a group one of the two roles belongs
  --    to, it cannot take away: then the message comes back, and that is a
  --    developer's job.
  foreach v_role in array array['anon', 'authenticated'] loop
    if not exists (select 1 from pg_roles where rolname = v_role) then
      continue;
    end if;
    execute format('revoke select (stimulus, scoring) on public.watch_questions from %I', v_role);
    foreach v_col in array array['answer', 'working_en', 'working_hi', 'stimulus', 'scoring'] loop
      -- A column that is not there cannot be read (and asking about it by name would be an error).
      if not exists (select 1 from information_schema.columns
                      where table_schema = 'public' and table_name = 'watch_questions' and column_name = v_col) then
        continue;
      end if;
      if has_column_privilege(v_role::name, 'public.watch_questions'::text, v_col, 'SELECT'::text) then
        raise exception 'Station Master: the role "%" can read watch_questions.%, so an answer key would not be safe. Nothing was changed. Run supabase/house-pictures.sql (it puts the grants right), then this file again. If this message comes back, show it to the developer.', v_role, v_col;
      end if;
    end loop;
  end loop;

  -- 5. Last of all: the mark that this file has been run. The portal asks for
  --    this number. While the function is missing, the admin panel says "one
  --    more step in the database" and Station Master stays switched off.
  execute 'create or replace function public.station_master_version()
           returns integer
           language sql
           immutable
           as $version$ select 1 $version$';

  revoke all on function public.station_master_version() from public, anon, authenticated;
  grant execute on function public.station_master_version() to service_role;

  -- The API learns of the new columns and of the function at once.
  perform pg_notify('pgrst', 'reload schema');
end
$station_master$;
