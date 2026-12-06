CREATE TABLE IF NOT EXISTS `product` (
    `id` bigint NOT NULL AUTO_INCREMENT,
    `name` varchar(150) NOT NULL,
    `description` varchar(255) NOT NULL,
    `price` decimal(65,2) NOT NULL,
    PRIMARY KEY (`id`),
    CONSTRAINT `ck_product_positive_price` CHECK (`price` > 0)
);
