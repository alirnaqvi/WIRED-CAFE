alter table inventory_items add column if not exists vendor_name text not null default '';

update inventory_items
set vendor_name = 'WIRED'
where vendor_name = '';
