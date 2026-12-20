update categories
set vendor_name = 'WIRED', vendor_bp = 0, owner_bp = 10000
where id = 'cat_coffee';

update categories set sort = sort + 6 where kind = 'food';

insert into categories (id, name, kind, vendor_name, vendor_bp, owner_bp, sort) values
  ('cat_flavoured', 'Flavoured Coffee', 'coffee', 'WIRED', 0, 10000, 2),
  ('cat_matcha', 'Matcha', 'coffee', 'WIRED', 0, 10000, 3),
  ('cat_speciality', 'Speciality Brews', 'coffee', 'WIRED', 0, 10000, 4);

update menu_items set price_paisa = 55000, sort = 1, active = true where id = 'item_espresso';
update menu_items set price_paisa = 65000, sort = 3, active = true where id = 'item_americano';
update menu_items set price_paisa = 78500, sort = 4, active = true where id = 'item_cappuccino';
update menu_items set price_paisa = 87500, sort = 6, active = true where id = 'item_mocha';
update menu_items set active = false where id in ('item_latte', 'item_iced');

insert into menu_items (id, category_id, name, price_paisa, purchase_paisa, sort) values
  ('item_longblack', 'cat_coffee', 'Long Black', 65000, 0, 2),
  ('item_spanish', 'cat_coffee', 'Spanish Latte', 79500, 0, 5),
  ('item_hazelnut', 'cat_flavoured', 'Hazelnut Latte', 101500, 0, 1),
  ('item_hazelnut_sf', 'cat_flavoured', 'Hazelnut Latte (Sugar Free)', 119500, 0, 2),
  ('item_pumpkin', 'cat_flavoured', 'Pumpkin Spice Latte', 109500, 0, 3),
  ('item_salted', 'cat_flavoured', 'Salted Caramel Latte', 109500, 0, 4),
  ('item_frenchvanilla', 'cat_flavoured', 'French Vanilla Latte', 109500, 0, 5),
  ('item_matcha', 'cat_matcha', 'Plain Matcha', 112000, 0, 1),
  ('item_matcha_strawberry', 'cat_matcha', 'Strawberry Matcha', 120000, 0, 2),
  ('item_montblanc', 'cat_speciality', 'Mont Blanc', 119500, 0, 1),
  ('item_tiramisu', 'cat_speciality', 'Tiramisu Latte', 120000, 0, 2),
  ('item_brulee', 'cat_speciality', 'Crème Brûlée Latte', 120000, 0, 3);

insert into recipes (menu_item_id, inventory_item_id, qty) values
  ('item_longblack', 'inv_lid', 1),
  ('item_longblack', 'inv_sleeve', 1),
  ('item_spanish', 'inv_lid', 1),
  ('item_spanish', 'inv_sleeve', 1),
  ('item_hazelnut', 'inv_lid', 1),
  ('item_hazelnut', 'inv_sleeve', 1),
  ('item_hazelnut_sf', 'inv_lid', 1),
  ('item_hazelnut_sf', 'inv_sleeve', 1),
  ('item_pumpkin', 'inv_lid', 1),
  ('item_pumpkin', 'inv_sleeve', 1),
  ('item_salted', 'inv_lid', 1),
  ('item_salted', 'inv_sleeve', 1),
  ('item_frenchvanilla', 'inv_lid', 1),
  ('item_frenchvanilla', 'inv_sleeve', 1),
  ('item_matcha', 'inv_lid', 1),
  ('item_matcha', 'inv_sleeve', 1),
  ('item_matcha_strawberry', 'inv_lid', 1),
  ('item_matcha_strawberry', 'inv_sleeve', 1),
  ('item_montblanc', 'inv_lid', 1),
  ('item_montblanc', 'inv_sleeve', 1),
  ('item_tiramisu', 'inv_lid', 1),
  ('item_tiramisu', 'inv_sleeve', 1),
  ('item_brulee', 'inv_lid', 1),
  ('item_brulee', 'inv_sleeve', 1);
