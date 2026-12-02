-- Whether a product's checkout asks for the buyer's address (Alex, 2026-12-02). Off: the 주소 step is left out
-- of the page (the steps are numbered 1, 2… without it) and the order is saved with an empty address.
-- Every existing product keeps asking, as before.
ALTER TABLE shop_products ADD COLUMN ask_address boolean NOT NULL DEFAULT true;
