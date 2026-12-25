-- Extend the existing catalog. Prices use the same subunits as beacon_rewards.
insert into private.beacon_cosmetic_catalog (id, slot, price)
select theme.id || '-series-' || product.slot, product.slot,
       theme.factor * product.coins * 12600
from (values
  ('lagoon', 1),
  ('solstice', 1),
  ('clover', 1),
  ('iris', 1),
  ('nova', 1),
  ('alpine', 2),
  ('midnight', 2),
  ('sakura', 2),
  ('drift', 2),
  ('citrus', 2),
  ('ember', 3),
  ('bloom', 3),
  ('glacier', 3),
  ('bamboo', 3),
  ('thunder', 3),
  ('cosmos', 4),
  ('reef', 4),
  ('jade', 4),
  ('pulse', 4),
  ('atlas', 4)
) as theme(id, factor)
cross join (values
  ('card', 25),
  ('profile_set', 35),
  ('community', 40),
  ('ring', 15),
  ('status', 10),
  ('skin', 60),
  ('frame', 30),
  ('beam', 20)
) as product(slot, coins);
