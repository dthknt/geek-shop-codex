package br.com.erudio.services;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.stream.LongStream;

import br.com.erudio.data.dto.ProductCardDTO;
import br.com.erudio.exception.BadRequestException;
import br.com.erudio.exception.ResourceNotFoundException;
import br.com.erudio.fixtures.MockProduct;
import br.com.erudio.repository.ProductRepository;
import br.com.erudio.repository.projection.ProductImage;
import br.com.erudio.services.impl.ProductCatalogServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.web.PagedResourcesAssembler;
import org.springframework.hateoas.Link;
import org.springframework.hateoas.PagedModel;
import org.springframework.hateoas.server.core.EmbeddedWrapper;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProductCatalogServiceTest {

    @Mock
    private ProductRepository repository;

    @Spy
    private PagedResourcesAssembler<ProductCardDTO> assembler = new PagedResourcesAssembler<>(null, null);

    @InjectMocks
    private ProductCatalogServiceImpl service;

    @Test
    void recentCardsCarryImageLinksOnlyWhenAnImageExists() {
        when(repository.findRecentProducts(PageRequest.of(0, 4)))
                .thenReturn(List.of(MockProduct.summary(7L, "image/png"), MockProduct.summary(3L, null)));

        var cards = service.findRecent();

        assertThat(cards).extracting(ProductCardDTO::getId).containsExactly(7L, 3L);
        assertThat(cards.getFirst().getImageUrl()).endsWith("/api/product/v1/7/image");
        assertThat(cards.getLast().getImageUrl()).isNull();
    }

    @Test
    void catalogPageAdvertisesNavigationAndTwelveItemMetadata() {
        var request = PageRequest.of(1, 12);
        var products = LongStream.rangeClosed(13, 24)
                .mapToObj(id -> MockProduct.summary(id, null))
                .toList();
        when(repository.findCatalogProducts(request)).thenReturn(new PageImpl<>(products, request, 25));

        var result = service.findPage(1);

        assertThat(result.getContent()).hasSize(12);
        assertThat(result.getMetadata()).isEqualTo(new PagedModel.PageMetadata(12, 1, 25, 3));
        assertPageLink(result.getRequiredLink("first"), 0);
        assertPageLink(result.getRequiredLink("prev"), 0);
        assertPageLink(result.getRequiredLink("self"), 1);
        assertPageLink(result.getRequiredLink("next"), 2);
        assertPageLink(result.getRequiredLink("last"), 2);
    }

    @Test
    void emptyCatalogPageKeepsMetadataAndSelfLink() {
        var request = PageRequest.of(0, 12);
        when(repository.findCatalogProducts(request)).thenReturn(Page.empty(request));

        var result = service.findPage(0);

        assertThat(result.getContent()).singleElement().isInstanceOfSatisfying(EmbeddedWrapper.class, productList -> {
            assertThat(productList.getRelTargetType()).isEqualTo(ProductCardDTO.class);
            assertThat((Collection<?>) productList.getValue()).isEmpty();
        });
        assertThat(result.getMetadata().getTotalElements()).isZero();
        assertPageLink(result.getRequiredLink("self"), 0);
        assertThat(result.getLink("prev")).isEmpty();
        assertThat(result.getLink("next")).isEmpty();
    }

    @Test
    void rejectsARequestedOffsetBeyondTheRepositoryLimit() {
        assertThatThrownBy(() -> service.findPage(Integer.MAX_VALUE))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("excede o limite");
        verifyNoInteractions(repository);
    }

    @Test
    void returnsStoredImageWithOriginalMediaType() {
        var stored = new ProductImage(new byte[] {1, 2, 3}, "image/webp");
        when(repository.findImageByProductId(7L)).thenReturn(Optional.of(stored));

        assertThat(service.findImage(7L)).isSameAs(stored);
    }

    @Test
    void rejectsImageLookupWhenTheRepositoryHasNoImage() {
        when(repository.findImageByProductId(3L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.findImage(3L))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("Imagem de produto não encontrada.");
    }

    private void assertPageLink(Link link, int page) {
        var uri = link.toUri();
        assertThat(uri.getPath()).endsWith("/api/product/v1/page");
        assertThat(uri.getQuery().split("&")).contains("page=" + page);
    }
}
