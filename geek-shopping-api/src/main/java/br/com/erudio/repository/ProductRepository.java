package br.com.erudio.repository;

import java.util.List;
import java.util.Optional;

import br.com.erudio.data.dto.ProductDTO;
import br.com.erudio.model.Product;
import br.com.erudio.repository.projection.ProductImage;
import br.com.erudio.repository.projection.ProductSummary;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProductRepository extends JpaRepository<Product, Long> {

    String PRODUCT_SUMMARIES = """
            select new br.com.erudio.repository.projection.ProductSummary(
                p.id, p.name, p.description, p.price, p.imageMediaType)
            from Product p
            order by p.createdAt desc, p.id desc
            """;

    @Query("""
            select new br.com.erudio.data.dto.ProductDTO(p.id, p.name, p.description, p.price)
            from Product p order by p.id
            """)
    List<ProductDTO> findLegacyProducts();

    @Query(PRODUCT_SUMMARIES)
    List<ProductSummary> findRecentProducts(Pageable pageable);

    @Query(value = PRODUCT_SUMMARIES, countQuery = "select count(p) from Product p")
    Page<ProductSummary> findCatalogProducts(Pageable pageable);

    @Query("""
            select new br.com.erudio.repository.projection.ProductImage(p.imageData, p.imageMediaType)
            from Product p where p.id = :id and p.imageMediaType is not null
            """)
    Optional<ProductImage> findImageByProductId(@Param("id") Long id);
}
