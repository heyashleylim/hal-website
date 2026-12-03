-- How often an instalment plan charges after its first payment (Alex, 2026-12-03): 'month' (every product until
-- now, CiderPay periodDateType MONTH) or 'week' (WEEK), asked for to test real second and third charges within
-- two weeks instead of two months. CiderPay has no daily cycle (MONTH, WEEK, YEAR only).
-- An order keeps the period it was sold with in plan_terms.period (missing = month).
ALTER TABLE shop_products ADD COLUMN instalment_period text NOT NULL DEFAULT 'month'
  CONSTRAINT shop_products_instalment_period CHECK (instalment_period IN ('month', 'week'));
