package br.com.erudio.repository;

import java.time.LocalDateTime;

import br.com.erudio.data.dto.ProductDTO;
import br.com.erudio.integrationtests.MySqlTestDatabase;
import br.com.erudio.repository.projection.ProductSummary;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mysql.MySQLContainer;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@Testcontainers(disabledWithoutDocker = true)
class ProductRepositoryTest {

    @Container
    @ServiceConnection
    static final MySQLContainer DATABASE = MySqlTestDatabase.create();

    @Autowired
    private ProductRepository repository;

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void recentProductsSortCreationDatesThenIdsAndLimitTheResult() {
        var earlier = LocalDateTime.of(2026, 1, 2, 3, 0);
        var later = earlier.plusHours(1);
        insertProduct(100, earlier);
        insertProduct(101, later);
        insertProduct(102, later);
        insertProduct(103, earlier);
        insertProduct(104, earlier);
        insertProduct(200, null);

        var recent = repository.findRecentProducts(PageRequest.of(0, 4));

        assertThat(recent).extracting(ProductSummary::id).containsExactly(102L, 101L, 104L, 103L);
    }

    @Test
    void catalogIncludesOlderAndLegacyProductsOnTheFollowingPage() {
        var createdAt = LocalDateTime.of(2026, 1, 2, 3, 0);
        for (int id = 100; id <= 112; id++) {
            insertProduct(id, createdAt);
        }
        var first = repository.findCatalogProducts(PageRequest.of(0, 12));
        var next = repository.findCatalogProducts(PageRequest.of(1, 12));

        assertThat(first.getContent()).hasSize(12);
        assertThat(first.getContent().getFirst().id()).isEqualTo(112L);
        assertThat(first.getContent().getLast().id()).isEqualTo(101L);
        assertThat(first.getTotalElements()).isEqualTo(16);
        assertThat(first.hasNext()).isTrue();
        assertThat(next.getContent()).extracting(ProductSummary::id).containsExactly(100L, 3L, 2L, 1L);
        assertThat(next.hasNext()).isFalse();
    }

    @Test
    void legacyReadKeepsTheSeedIdsNamesAndPrices() {
        var legacy = repository.findLegacyProducts();

        assertThat(legacy).extracting(ProductDTO::getId).containsExactly(1L, 2L, 3L);
        assertThat(legacy.getFirst().getName()).isEqualTo("Teclado mecânico");
        assertThat(legacy.getFirst().getPrice()).isEqualByComparingTo("299.90");
    }

    @Test
    void imageLookupProjectsStoredBytesAndMediaType() {
        var bytes = new byte[] {1, 2, 3};
        insertProduct(100, LocalDateTime.of(2026, 1, 2, 3, 0));
        jdbc.update("UPDATE product SET image_data = ?, image_media_type = ? WHERE id = 100", bytes, "image/png");

        var image = repository.findImageByProductId(100L).orElseThrow();

        assertThat(image.data()).containsExactly(bytes);
        assertThat(image.mediaType()).isEqualTo("image/png");
    }

    @Test
    void imageLookupIsEmptyForALegacyProductWithoutImage() {
        assertThat(repository.findImageByProductId(1L)).isEmpty();
    }

    private void insertProduct(int id, LocalDateTime createdAt) {
        jdbc.update("""
                INSERT INTO product (id, name, description, price, created_at)
                VALUES (?, 'Produto do teste', 'Descrição', 12.50, ?)
                """, id, createdAt);
    }
}
