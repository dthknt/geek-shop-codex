package br.com.erudio.mapper;

import java.time.LocalDateTime;

import br.com.erudio.fixtures.MockProduct;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;

class ProductMapperTest {

    private final ProductMapper mapper = Mappers.getMapper(ProductMapper.class);

    @Test
    void mapsProductFieldsWithoutAcceptingAnInputId() {
        var input = MockProduct.dto();

        var entity = mapper.toEntity(input);

        assertThat(entity.getId()).isNull();
        assertThat(entity.getName()).isEqualTo(input.getName());
        assertThat(entity.getDescription()).isEqualTo(input.getDescription());
        assertThat(entity.getPrice()).isEqualByComparingTo(input.getPrice());
    }

    @Test
    void updatePreservesIdCreationDateAndImage() {
        var entity = MockProduct.entity();
        var createdAt = LocalDateTime.of(2026, 1, 2, 3, 4);
        var image = new byte[] {1, 2, 3};
        ReflectionTestUtils.setField(entity, "createdAt", createdAt);
        entity.attachImage(image, "image/png");
        var input = MockProduct.dto();
        input.setName("Teclado");

        mapper.updateEntity(input, entity);

        assertThat(entity.getName()).isEqualTo("Teclado");
        assertThat(entity.getId()).isEqualTo(7L);
        assertThat(entity).hasFieldOrPropertyWithValue("createdAt", createdAt)
                .hasFieldOrPropertyWithValue("imageMediaType", "image/png")
                .hasFieldOrPropertyWithValue("imageData", image);
    }
}
