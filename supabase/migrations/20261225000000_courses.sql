-- Trasa każdego przejazdu: [{"start": "9:30", "gates": 38, "setter": "Imię Nazwisko"}, ...]
alter table races add column if not exists courses jsonb not null default '[]'::jsonb;
-- Drabinka slalomu równoległego: rundy 1/8, 1/4, 1/2 i finały, po dwa miejsca na parę (typ Bracket).
alter table races add column if not exists bracket jsonb;
