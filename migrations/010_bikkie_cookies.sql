insert into categories (id, name, kind, vendor_name, vendor_bp, owner_bp, sort, active)
values ('cat_bikkie', 'Bikkie cookies', 'food', 'Bikkie cookies', 7000, 3000, 26, true)
on conflict (id) do nothing;

insert into menu_items (id, category_id, name, price_paisa, purchase_paisa, vendor_name, sort, active)
values
  ('item_bikkie_loaded', 'cat_bikkie', 'Chocolate Loaded Bikkie', 50000, 35000, 'Bikkie cookies', 1, true),
  ('item_bikkie_double', 'cat_bikkie', 'Double Chocolate Bikkie', 52000, 36000, 'Bikkie cookies', 2, true),
  ('item_bikkie_walnut', 'cat_bikkie', 'Chocolate Chip Walnut Bikkie', 52000, 36000, 'Bikkie cookies', 3, true)
on conflict (id) do nothing;
