-- Dodatkowa klasyfikacja samego giganta (nieoficjalna; suma wszystkich punktów z GS).
alter table standings drop constraint standings_category_check;
alter table standings add constraint standings_category_check check (category in ('gen', 'sl', 'gs'));
