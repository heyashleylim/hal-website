-- Shop: a promotion per product (Alex, 2026-12-02). Between promo_starts_at and promo_ends_at the product sells at
-- its promotion prices, and its regular price is shown crossed out (checkout and the pages linked to the product,
-- /api/shop?action=product). Before and after, nothing changes: the product's own prices apply.
-- Not the same as sale_starts_at / sale_ends_at, which say when the product can be bought at all.
--
-- promo: {} (no promotion) or
--   { label, price_krw, price_usd, instalment_first, instalment_monthly, options: { <option key>: { price_krw, price_usd } } }
-- Every price is optional: an empty one keeps the regular price. The instalment count never changes. Rules in
-- api/_lib/shop/pricing.js (atTime), checked by the admin (api/_lib/admin/shop-products.js promoInput).
ALTER TABLE shop_products ADD COLUMN promo_starts_at timestamptz;
ALTER TABLE shop_products ADD COLUMN promo_ends_at   timestamptz;
ALTER TABLE shop_products ADD COLUMN promo           jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(promo) = 'object');
ALTER TABLE shop_products ADD CONSTRAINT shop_products_promo_window
  CHECK ((promo_starts_at IS NULL) = (promo_ends_at IS NULL) AND (promo_starts_at IS NULL OR promo_starts_at < promo_ends_at));
