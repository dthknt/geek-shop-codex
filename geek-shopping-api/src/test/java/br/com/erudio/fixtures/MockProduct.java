package br.com.erudio.fixtures;

import java.math.BigDecimal;

import br.com.erudio.data.dto.ProductDTO;
import br.com.erudio.model.Product;
import br.com.erudio.repository.projection.ProductSummary;

public final class MockProduct {

    private MockProduct() {}

    public static ProductDTO dto() {
        return new ProductDTO(99L, "Mouse", "Mouse sem fio", new BigDecimal("99.90"));
    }

    public static Product entity() {
        var product = dto();
        var entity = new Product();
        entity.setId(7L);
        entity.setName(product.getName());
        entity.setDescription(product.getDescription());
        entity.setPrice(product.getPrice());
        return entity;
    }

    public static ProductSummary summary(Long id, String imageMediaType) {
        var product = dto();
        return new ProductSummary(id, product.getName(), product.getDescription(), product.getPrice(), imageMediaType);
    }
}
