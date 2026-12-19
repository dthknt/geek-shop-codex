-- Cria categorias e permite associar cada produto a uma categoria do catálogo.
CREATE TABLE category (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(150) NOT NULL,
    PRIMARY KEY (id)
) ENGINE = InnoDB;

ALTER TABLE product
    ADD COLUMN category_id BIGINT NULL,
    ADD INDEX idx_product_category_id (category_id),
    ADD CONSTRAINT fk_product_category
        FOREIGN KEY (category_id) REFERENCES category (id)
        ON DELETE RESTRICT;
