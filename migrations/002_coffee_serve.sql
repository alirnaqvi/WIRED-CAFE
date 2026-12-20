alter table order_lines add column serve_label text;

alter table held_lines add column size_oz integer;
alter table held_lines add column temperature text;
alter table held_lines add column ice_style text;
alter table held_lines add column sugar text;
alter table held_lines add column extra_shot boolean not null default false;

alter table inventory_items add column cup_oz integer;
alter table inventory_items add column hot_only boolean not null default false;
alter table inventory_items add constraint inventory_cup_oz check (cup_oz is null or cup_oz in (8, 12));

update inventory_items set cup_oz = 8 where id = 'inv_cup8';
update inventory_items set cup_oz = 12 where id = 'inv_cup12';
update inventory_items set hot_only = true where id = 'inv_sleeve';

update menu_items set active = false where id = 'item_iced';
