alter table menu_items
  add column purchase_paisa integer not null default 0 check (purchase_paisa >= 0);

update categories set active = false where id in ('cat_brownie', 'cat_cupcake');
update menu_items set active = false where category_id in ('cat_brownie', 'cat_cupcake');

insert into categories (id, name, kind, vendor_name, vendor_bp, owner_bp, sort) values
  ('cat_hotbreads', 'Hot Breads Bakery', 'food', 'Hot Breads Bakery', 7031, 2969, 4),
  ('cat_bakedspot', 'Baked Spot Brownies', 'food', 'Baked Spot Brownies', 6444, 3556, 5),
  ('cat_deli', 'Deli051', 'food', 'Deli051', 7645, 2355, 6),
  ('cat_toast', 'Toast Trap', 'food', 'Toast Trap', 7500, 2500, 7),
  ('cat_secret', 'The Secret Kitchen', 'food', 'The Secret Kitchen', 6154, 3846, 8),
  ('cat_nextdoor', 'Chef Next Door', 'food', 'Chef Next Door', 7000, 3000, 9);

insert into menu_items (id, category_id, name, price_paisa, purchase_paisa, sort) values
  ('item_hb_mille', 'cat_hotbreads', 'Mille-feuille', 64000, 45000, 1),
  ('item_hb_eclair', 'cat_hotbreads', 'Classic Eclair', 54000, 39000, 2),
  ('item_hb_paris', 'cat_hotbreads', 'Paris-Brest', 65000, 45000, 3),
  ('item_hb_fruit', 'cat_hotbreads', 'Fresh Fruit Tart', 68000, 48000, 4),
  ('item_hb_lemon', 'cat_hotbreads', 'Lemon Tart', 58000, 40000, 5),
  ('item_hb_peanut', 'cat_hotbreads', 'Peanut Butter Tart', 58000, 40000, 6),
  ('item_bs_fudge', 'cat_bakedspot', 'Classic Fudge', 45000, 29000, 1),
  ('item_bs_caramel', 'cat_bakedspot', 'Salted Caramel', 50000, 31000, 2),
  ('item_bs_triple', 'cat_bakedspot', 'Triple Chocolate', 50000, 31000, 3),
  ('item_bs_cookie', 'cat_bakedspot', 'Cookie Dough', 54000, 31000, 4),
  ('item_bs_peanut', 'cat_bakedspot', 'Peanut Butter', 50000, 31000, 5),
  ('item_bs_velvet', 'cat_bakedspot', 'Red Velvet Cheesecake', 59000, 33000, 6),
  ('item_bs_bounty', 'cat_bakedspot', 'Bounty Brownie', 54000, 38000, 7),
  ('item_bs_snickers', 'cat_bakedspot', 'Snickers Brownie', 54000, 38000, 8),
  ('item_deli_pepperoni', 'cat_deli', 'Pepperoni Melt', 155000, 118500, 1),
  ('item_deli_pesto', 'cat_deli', 'Pesto Chicken (no cheese)', 155000, 118500, 2),
  ('item_deli_parm', 'cat_deli', 'Chicken Parmesanesto', 165000, 126000, 3),
  ('item_deli_cheese', 'cat_deli', 'Grilled Cheese', 155000, 118500, 4),
  ('item_deli_halloumi', 'cat_deli', 'Onion Jam & Grilled Halloumi', 155000, 115000, 5),
  ('item_deli_salad', 'cat_deli', 'Grilled Halloumi Salad', 125000, 95500, 6),
  ('item_tt_brisket', 'cat_toast', 'Beef Brisket Sandwich', 170000, 127500, 1),
  ('item_tt_salami', 'cat_toast', 'Pepperoni & Salami Sandwich', 140000, 105000, 2),
  ('item_sk_eclair', 'cat_secret', 'Chocolate Eclair', 65000, 40000, 1),
  ('item_sk_cookies', 'cat_secret', 'Cookies & Cream', 65000, 40000, 2),
  ('item_sk_panna', 'cat_secret', 'Panna Cotta', 65000, 40000, 3),
  ('item_sk_lotus', 'cat_secret', 'Lotus Biscoff', 80000, 55000, 4),
  ('item_sk_yogurt', 'cat_secret', 'Greek Yogurt Bowl', 80000, 58000, 5),
  ('item_sk_sesame', 'cat_secret', 'Sesame Chicken Rice Bowl', 125000, 85000, 6),
  ('item_sk_chilli', 'cat_secret', 'Chicken Chilli Dry Rice Bowl', 125000, 85000, 7),
  ('item_cnd_ranch', 'cat_nextdoor', 'Spicy Ranch Chicken Wrap', 78000, 54600, 1),
  ('item_cnd_buffalo', 'cat_nextdoor', 'Buffalo Chicken Wrap with Cilantro & Lime Crema', 78000, 54600, 2),
  ('item_cnd_bbq', 'cat_nextdoor', 'Honey BBQ Chicken Wrap', 78000, 54600, 3),
  ('item_cnd_chipotle', 'cat_nextdoor', 'Chipotle Chicken Bowl with Charred Corn & Rice', 95000, 66500, 4);
