create table users (
  id text primary key,
  name text not null,
  username text not null unique,
  password_hash text not null,
  role text not null check (role in ('developer', 'superadmin', 'cashier')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table sessions (
  id text primary key,
  user_id text not null references users(id),
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table settings (
  id integer primary key check (id = 1),
  cafe_name text not null default 'WIRED Cafe',
  splits_confirmed boolean not null default false
);

insert into settings (id, cafe_name, splits_confirmed) values (1, 'WIRED Cafe', false);

create table categories (
  id text primary key,
  name text not null,
  kind text not null check (kind in ('coffee', 'food')),
  vendor_name text not null,
  vendor_bp integer not null check (vendor_bp >= 0 and vendor_bp <= 10000),
  owner_bp integer not null check (owner_bp >= 0 and owner_bp <= 10000),
  sort integer not null default 0,
  active boolean not null default true,
  constraint categories_split check (vendor_bp + owner_bp = 10000)
);

create table menu_items (
  id text primary key,
  category_id text not null references categories(id),
  name text not null,
  price_paisa integer not null check (price_paisa >= 0),
  sort integer not null default 0,
  active boolean not null default true
);

create table discount_rules (
  id text primary key,
  name text not null,
  kind text not null check (kind in ('coffee', 'food')),
  mode text not null check (mode in ('percent', 'fixed')),
  percent_bp integer,
  amount_paisa integer,
  active boolean not null default true
);

create table shifts (
  id text primary key,
  user_id text not null references users(id),
  opening_float_paisa integer not null,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  counted_cash_paisa integer,
  expected_cash_paisa integer,
  variance_paisa integer,
  note text
);

create table orders (
  id text primary key,
  number integer,
  business_date date not null,
  status text not null check (status in ('held', 'paid', 'void')),
  cashier_id text not null references users(id),
  shift_id text references shifts(id),
  subtotal_paisa integer not null default 0,
  coffee_discount_paisa integer not null default 0,
  food_discount_paisa integer not null default 0,
  total_paisa integer not null default 0,
  payment_method text check (payment_method in ('cash', 'card')),
  tendered_paisa integer,
  change_paisa integer,
  coffee_discount_label text,
  food_discount_label text,
  coffee_rule_id text,
  food_rule_id text,
  note text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  voided_at timestamptz,
  void_reason text,
  voided_by text references users(id),
  unique (business_date, number)
);

create table order_lines (
  id text primary key,
  order_id text not null references orders(id) on delete cascade,
  menu_item_id text references menu_items(id),
  name text not null,
  category_name text not null,
  kind text not null,
  vendor_name text not null,
  vendor_bp integer not null,
  owner_bp integer not null,
  unit_price_paisa integer not null,
  qty integer not null check (qty > 0),
  line_subtotal_paisa integer not null,
  discount_paisa integer not null,
  line_net_paisa integer not null,
  vendor_share_paisa integer not null,
  owner_share_paisa integer not null
);

create table held_lines (
  id text primary key,
  order_id text not null references orders(id) on delete cascade,
  menu_item_id text not null references menu_items(id),
  qty integer not null check (qty > 0)
);

create table day_counters (
  business_date date primary key,
  last_number integer not null
);

create table inventory_items (
  id text primary key,
  name text not null,
  unit text not null default 'pcs',
  on_hand integer not null default 0,
  reorder_level integer not null default 0,
  is_cup boolean not null default false,
  active boolean not null default true
);

create table recipes (
  menu_item_id text not null references menu_items(id) on delete cascade,
  inventory_item_id text not null references inventory_items(id),
  qty integer not null check (qty > 0),
  primary key (menu_item_id, inventory_item_id)
);

create table stock_moves (
  id text primary key,
  inventory_item_id text not null references inventory_items(id),
  qty_delta integer not null,
  reason text not null check (reason in ('receive', 'sale', 'waste', 'count', 'void')),
  note text,
  order_id text references orders(id),
  user_id text references users(id),
  created_at timestamptz not null default now()
);

create table petty_cash (
  id text primary key,
  direction text not null check (direction in ('in', 'out')),
  source text not null check (source in ('box', 'drawer')),
  amount_paisa integer not null check (amount_paisa > 0),
  category text not null,
  note text not null,
  shift_id text references shifts(id),
  user_id text not null references users(id),
  created_at timestamptz not null default now()
);

create table activity (
  id text primary key,
  user_id text references users(id),
  action text not null,
  detail text not null,
  created_at timestamptz not null default now()
);

create index orders_day_idx on orders (business_date, status);
create index order_lines_order_idx on order_lines (order_id);
create index stock_moves_item_idx on stock_moves (inventory_item_id, created_at);
create index petty_cash_created_idx on petty_cash (created_at);
create index shifts_open_idx on shifts (user_id) where closed_at is null;

insert into categories (id, name, kind, vendor_name, vendor_bp, owner_bp, sort) values
  ('cat_coffee', 'Coffee', 'coffee', 'Coffee vendor (sample)', 7000, 3000, 1),
  ('cat_brownie', 'Brownies', 'food', 'Brownie vendor (sample)', 6000, 4000, 2),
  ('cat_cupcake', 'Cupcakes', 'food', 'Cupcake vendor (sample)', 5500, 4500, 3);

insert into menu_items (id, category_id, name, price_paisa, sort) values
  ('item_espresso', 'cat_coffee', 'Espresso', 40000, 1),
  ('item_americano', 'cat_coffee', 'Americano', 50000, 2),
  ('item_cappuccino', 'cat_coffee', 'Cappuccino', 65000, 3),
  ('item_latte', 'cat_coffee', 'Latte', 70000, 4),
  ('item_mocha', 'cat_coffee', 'Mocha', 75000, 5),
  ('item_iced', 'cat_coffee', 'Iced latte', 75000, 6),
  ('item_brownie', 'cat_brownie', 'Classic brownie', 45000, 1),
  ('item_walnut', 'cat_brownie', 'Walnut brownie', 55000, 2),
  ('item_vanilla', 'cat_cupcake', 'Vanilla cupcake', 38000, 1),
  ('item_chocolate', 'cat_cupcake', 'Chocolate cupcake', 38000, 2),
  ('item_velvet', 'cat_cupcake', 'Red velvet cupcake', 42000, 3);

insert into inventory_items (id, name, unit, on_hand, reorder_level, is_cup) values
  ('inv_cup8', '8oz cups', 'pcs', 240, 60, true),
  ('inv_cup12', '12oz cups', 'pcs', 360, 80, true),
  ('inv_lid', 'Lids', 'pcs', 500, 120, false),
  ('inv_sleeve', 'Sleeves', 'pcs', 200, 40, false),
  ('inv_bbox', 'Brownie boxes', 'pcs', 80, 20, false),
  ('inv_cbox', 'Cupcake boxes', 'pcs', 80, 20, false);

insert into recipes (menu_item_id, inventory_item_id, qty) values
  ('item_espresso', 'inv_cup8', 1),
  ('item_espresso', 'inv_lid', 1),
  ('item_americano', 'inv_cup8', 1),
  ('item_americano', 'inv_lid', 1),
  ('item_cappuccino', 'inv_cup12', 1),
  ('item_cappuccino', 'inv_lid', 1),
  ('item_cappuccino', 'inv_sleeve', 1),
  ('item_latte', 'inv_cup12', 1),
  ('item_latte', 'inv_lid', 1),
  ('item_latte', 'inv_sleeve', 1),
  ('item_mocha', 'inv_cup12', 1),
  ('item_mocha', 'inv_lid', 1),
  ('item_mocha', 'inv_sleeve', 1),
  ('item_iced', 'inv_cup12', 1),
  ('item_iced', 'inv_lid', 1),
  ('item_brownie', 'inv_bbox', 1),
  ('item_walnut', 'inv_bbox', 1),
  ('item_vanilla', 'inv_cbox', 1),
  ('item_chocolate', 'inv_cbox', 1),
  ('item_velvet', 'inv_cbox', 1);

insert into discount_rules (id, name, kind, mode, percent_bp, amount_paisa, active) values
  ('disc_coffee', 'Coffee 10% (sample)', 'coffee', 'percent', 1000, null, true),
  ('disc_food', 'Food 10% (sample)', 'food', 'percent', 1000, null, true);
