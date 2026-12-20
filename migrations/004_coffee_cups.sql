delete from recipes
where inventory_item_id in (
  select id from inventory_items where cup_oz is not null
);
