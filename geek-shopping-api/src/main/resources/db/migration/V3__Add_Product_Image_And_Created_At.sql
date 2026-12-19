ALTER TABLE product
    ADD COLUMN image_data MEDIUMBLOB NULL,
    ADD COLUMN image_media_type VARCHAR(16) NULL,
    ADD COLUMN created_at DATETIME(6) NULL,
    ADD INDEX idx_product_recency (created_at DESC, id DESC);
