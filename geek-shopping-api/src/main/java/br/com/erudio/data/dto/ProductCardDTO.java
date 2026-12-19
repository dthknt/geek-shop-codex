/* Representa os dados e a referência da imagem necessários aos cards da Home. */
package br.com.erudio.data.dto;

import java.math.BigDecimal;

import org.springframework.hateoas.RepresentationModel;
import org.springframework.hateoas.server.core.Relation;

@Relation(itemRelation = "product", collectionRelation = "products")
public class ProductCardDTO extends RepresentationModel<ProductCardDTO> {

    private final Long id;
    private final String name;
    private final String description;
    private final BigDecimal price;
    private final String imageUrl;

    public ProductCardDTO(Long id, String name, String description, BigDecimal price, String imageUrl) {
        this.id = id;
        this.name = name;
        this.description = description;
        this.price = price;
        this.imageUrl = imageUrl;
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    public BigDecimal getPrice() {
        return price;
    }

    public String getImageUrl() {
        return imageUrl;
    }
}
