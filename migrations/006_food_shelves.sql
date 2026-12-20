alter table menu_items add column vendor_name text;

update menu_items as item
set vendor_name = category.vendor_name
from categories as category
where category.id = item.category_id;

update menu_items set vendor_name = 'WIRED' where vendor_name is null or vendor_name = '';

alter table menu_items alter column vendor_name set not null;

insert into categories (id, name, kind, vendor_name, vendor_bp, owner_bp, sort) values
  ('cat_sandwiches', 'Sandwiches', 'food', 'Several vendors', 0, 10000, 20),
  ('cat_wraps', 'Wraps', 'food', 'Chef Next Door', 7000, 3000, 21),
  ('cat_salads', 'Salads', 'food', 'Deli051', 7640, 2360, 22),
  ('cat_bowls', 'Bowls', 'food', 'Several vendors', 0, 10000, 23),
  ('cat_brownies', 'Brownies', 'food', 'Baked Spot Brownies', 6444, 3556, 24),
  ('cat_desserts', 'Desserts', 'food', 'Several vendors', 0, 10000, 25);

update menu_items set category_id = 'cat_sandwiches', sort = 1 where id = 'item_deli_pepperoni';
update menu_items set category_id = 'cat_sandwiches', sort = 2 where id = 'item_deli_pesto';
update menu_items set category_id = 'cat_sandwiches', sort = 3 where id = 'item_deli_parm';
update menu_items set category_id = 'cat_sandwiches', sort = 4 where id = 'item_deli_cheese';
update menu_items set category_id = 'cat_sandwiches', sort = 5 where id = 'item_deli_halloumi';
update menu_items set category_id = 'cat_sandwiches', sort = 6 where id = 'item_tt_brisket';
update menu_items set category_id = 'cat_sandwiches', sort = 7 where id = 'item_tt_salami';

update menu_items set category_id = 'cat_wraps', sort = 1 where id = 'item_cnd_ranch';
update menu_items set category_id = 'cat_wraps', sort = 2 where id = 'item_cnd_buffalo';
update menu_items set category_id = 'cat_wraps', sort = 3 where id = 'item_cnd_bbq';

update menu_items set category_id = 'cat_salads', sort = 1 where id = 'item_deli_salad';

update menu_items set category_id = 'cat_bowls', sort = 1 where id = 'item_cnd_chipotle';
update menu_items set category_id = 'cat_bowls', sort = 2 where id = 'item_sk_sesame';
update menu_items set category_id = 'cat_bowls', sort = 3 where id = 'item_sk_chilli';
update menu_items set category_id = 'cat_bowls', sort = 4 where id = 'item_sk_yogurt';

update menu_items set category_id = 'cat_brownies', sort = 1 where id = 'item_bs_fudge';
update menu_items set category_id = 'cat_brownies', sort = 2 where id = 'item_bs_caramel';
update menu_items set category_id = 'cat_brownies', sort = 3 where id = 'item_bs_triple';
update menu_items set category_id = 'cat_brownies', sort = 4 where id = 'item_bs_cookie';
update menu_items set category_id = 'cat_brownies', sort = 5 where id = 'item_bs_peanut';
update menu_items set category_id = 'cat_brownies', sort = 6 where id = 'item_bs_velvet';
update menu_items set category_id = 'cat_brownies', sort = 7 where id = 'item_bs_bounty';
update menu_items set category_id = 'cat_brownies', sort = 8 where id = 'item_bs_snickers';

update menu_items set category_id = 'cat_desserts', sort = 1 where id = 'item_hb_mille';
update menu_items set category_id = 'cat_desserts', sort = 2 where id = 'item_hb_eclair';
update menu_items set category_id = 'cat_desserts', sort = 3 where id = 'item_hb_paris';
update menu_items set category_id = 'cat_desserts', sort = 4 where id = 'item_hb_fruit';
update menu_items set category_id = 'cat_desserts', sort = 5 where id = 'item_hb_lemon';
update menu_items set category_id = 'cat_desserts', sort = 6 where id = 'item_hb_peanut';
update menu_items set category_id = 'cat_desserts', sort = 7 where id = 'item_sk_eclair';
update menu_items set category_id = 'cat_desserts', sort = 8 where id = 'item_sk_cookies';
update menu_items set category_id = 'cat_desserts', sort = 9 where id = 'item_sk_panna';
update menu_items set category_id = 'cat_desserts', sort = 10 where id = 'item_sk_lotus';

update categories
set active = false
where id in (
  'cat_hotbreads',
  'cat_bakedspot',
  'cat_deli',
  'cat_toast',
  'cat_secret',
  'cat_nextdoor'
);
