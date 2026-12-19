package br.com.erudio.services;

import java.math.BigDecimal;
import java.util.Optional;

import br.com.erudio.data.dto.ProductDTO;
import br.com.erudio.exception.RequiredObjectIsNullException;
import br.com.erudio.exception.ResourceNotFoundException;
import br.com.erudio.mapper.ProductMapper;
import br.com.erudio.services.impl.ProductServiceImpl;
import br.com.erudio.model.Product;
import br.com.erudio.repository.ProductRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mapstruct.factory.Mappers;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProductServiceTest {

    @Mock
    private ProductRepository repository;

    private ProductService service;

    @BeforeEach
    void setUp() {
        service = new ProductServiceImpl(repository, Mappers.getMapper(ProductMapper.class));
    }

    @Test
    void createIgnoresClientSuppliedId() {
        var dto = product();
        dto.setId(999L);
        when(repository.save(any(Product.class))).thenAnswer(invocation -> {
            Product entity = invocation.getArgument(0);
            assertThat(entity.getId()).isNull();
            entity.setId(4L);
            return entity;
        });

        var created = service.create(dto);

        assertThat(created.getId()).isEqualTo(4L);
        assertThat(created.getPrice()).isEqualByComparingTo("99.90");
    }

    @Test
    void updatePreservesManagedEntityId() {
        var entity = new Product();
        entity.setId(7L);
        var dto = product();
        dto.setId(999L);
        when(repository.findById(7L)).thenReturn(Optional.of(entity));
        when(repository.save(entity)).thenReturn(entity);

        var updated = service.update(7L, dto);

        assertThat(updated.getId()).isEqualTo(7L);
        assertThat(updated.getName()).isEqualTo(dto.getName());
        assertThat(updated.getDescription()).isEqualTo(dto.getDescription());
        assertThat(updated.getPrice()).isEqualByComparingTo(dto.getPrice());
    }

    @Test
    void missingProductDoesNotBecomeAnUpsert() {
        when(repository.findById(80L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.update(80L, product()))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("Produto não encontrado para o ID 80.");
        verify(repository, never()).save(any());
    }

    @Test
    void deleteMissingProductReturnsNotFound() {
        when(repository.findById(80L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.delete(80L)).isInstanceOf(ResourceNotFoundException.class);
        verify(repository, never()).delete(any(Product.class));
    }

    @Test
    void createRejectsNullProduct() {
        assertThatThrownBy(() -> service.create(null)).isInstanceOf(RequiredObjectIsNullException.class);
        verify(repository, never()).save(any());
    }

    private ProductDTO product() {
        var dto = new ProductDTO();
        dto.setName("Mouse");
        dto.setDescription("Mouse sem fio");
        dto.setPrice(new BigDecimal("99.90"));
        return dto;
    }
}
