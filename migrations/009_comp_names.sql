update discount_rules set name = 'Complimentary coffee' where id = 'disc_comp_coffee';
update discount_rules set name = 'Complimentary food' where id = 'disc_comp_food';
update orders set coffee_discount_label = 'Complimentary coffee' where coffee_discount_label = 'Complimentary';
update orders set food_discount_label = 'Complimentary food' where food_discount_label = 'Complimentary';
