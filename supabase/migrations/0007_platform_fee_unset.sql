-- Putt Putt's Hut Hut: tell "no fee" apart from "nobody set a fee"
--
-- fee_bps = 0 meant two different things. Local cash really does take
-- nothing. eBay was shipped at 0 because no one had typed a rate yet, and
-- that zero flowed straight into profit as though eBay were free.
--
-- Null now means nobody has set it: the sale form says so instead of
-- filling in a fee of nothing. Zero keeps its plain meaning, a platform
-- that takes no cut. fee_fixed_cents stays not null and is only read when
-- fee_bps is set.
--
-- Safe to run more than once. Only pphh_ objects are touched. Existing rows
-- keep the zero they have, which now reads as "takes no cut": there are no
-- rows yet that mean anything else.

alter table pphh_platforms alter column fee_bps drop default;
alter table pphh_platforms alter column fee_bps drop not null;
