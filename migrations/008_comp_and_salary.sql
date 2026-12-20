insert into discount_rules (id, name, kind, mode, percent_bp, amount_paisa, active) values
  ('disc_comp_coffee', 'Complimentary coffee', 'coffee', 'percent', 10000, null, true),
  ('disc_comp_food', 'Complimentary food', 'food', 'percent', 10000, null, true)
on conflict (id) do nothing;
