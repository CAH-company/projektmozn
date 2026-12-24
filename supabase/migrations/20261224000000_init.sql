-- Liga MOZN: schemat bazy.
-- Aplikacja łączy się z bazą wyłącznie z serwera. RLS jest włączone bez żadnych polityk,
-- więc publiczne API Supabase (klucz anon) nie widzi żadnych danych.

create table seasons (
  year int primary key,
  name text not null,
  finished boolean not null default false
);

create table events (
  id int generated always as identity primary key,
  season int not null references seasons (year),
  kind text not null default 'liga' check (kind in ('liga', 'ofla')),
  no int not null,
  date date not null,
  place text not null,
  unique (season, kind, no)
);

create table uploads (
  id int generated always as identity primary key,
  filename text not null,
  data bytea not null,
  created_by text not null,
  created_at timestamptz not null default now()
);

create table races (
  id int generated always as identity primary key,
  event_id int not null references events (id) on delete cascade,
  group_no int not null check (group_no between 1 and 12),
  discipline text not null check (discipline in ('GS', 'SL', 'SL-KL', 'KR', 'PSL')),
  gates int,
  setter text,
  source_url text,
  upload_id int references uploads (id) on delete set null,
  -- brak pliku z czasami; miejsca odtworzone z punktów w oficjalnym rankingu
  from_ranking boolean not null default false,
  unique (event_id, group_no)
);

create table clubs (
  id int generated always as identity primary key,
  slug text not null unique,
  name text not null,
  search text not null
);

create table club_aliases (
  key text primary key,
  club_id int not null references clubs (id) on delete cascade
);

create table athletes (
  id int generated always as identity primary key,
  slug text not null unique,
  name text not null,
  birth_year int not null,
  girl boolean not null,
  search text not null
);

create table athlete_aliases (
  key text not null,
  birth_year int not null,
  girl boolean not null,
  athlete_id int not null references athletes (id) on delete cascade,
  primary key (key, birth_year, girl)
);

create table results (
  id int generated always as identity primary key,
  race_id int not null references races (id) on delete cascade,
  athlete_id int not null references athletes (id),
  club_id int references clubs (id),
  bib int,
  status text not null check (status in ('OK', 'DNF', 'DSQ', 'DNS')),
  place int,
  -- czasy w setnych sekundy
  run1 int,
  run2 int,
  total int,
  points int not null default 0,
  note text,
  unique (race_id, athlete_id)
);
create index results_athlete on results (athlete_id);
create index results_club on results (club_id);

-- Klasyfikacje przeliczane po każdej publikacji wyników.
create table standings (
  season int not null references seasons (year),
  category text not null check (category in ('gen', 'sl')),
  group_no int not null,
  athlete_id int not null references athletes (id),
  -- klub z ostatniego startu w sezonie (tak liczy MOZN)
  club_id int references clubs (id),
  place int not null,
  total int not null,
  gross int not null,
  -- numery edycji, które się liczą
  counted int[] not null,
  primary key (season, category, group_no, athlete_id)
);
create index standings_athlete on standings (athlete_id);
create index standings_club on standings (club_id);

create table admins (
  email text primary key,
  created_at timestamptz not null default now()
);

alter table seasons enable row level security;
alter table events enable row level security;
alter table uploads enable row level security;
alter table races enable row level security;
alter table clubs enable row level security;
alter table club_aliases enable row level security;
alter table athletes enable row level security;
alter table athlete_aliases enable row level security;
alter table results enable row level security;
alter table standings enable row level security;
alter table admins enable row level security;
