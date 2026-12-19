/* Entrega à Home os produtos recentes, o catálogo paginado e a imagem de cada produto. */
package br.com.erudio.services;

import java.util.List;

import br.com.erudio.data.dto.ProductCardDTO;
import br.com.erudio.exception.BadRequestException;
import br.com.erudio.exception.ResourceNotFoundException;
import br.com.erudio.repository.ProductRepository;
import br.com.erudio.repository.projection.ProductImage;
import br.com.erudio.repository.projection.ProductSummary;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.web.PagedResourcesAssembler;
import org.springframework.hateoas.Link;
import org.springframework.hateoas.PagedModel;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.UriComponentsBuilder;

@Service
@Transactional(readOnly = true)
public class ProductCatalogService {

    public static final String PRODUCT_PATH = "/api/product/v1";
    public static final String PAGE_PATH = "/page";
    public static final String IMAGE_PATH = "/{id}/image";

    private static final int RECENT_LIMIT = 4;
    private static final int PAGE_SIZE = 12;

    private final ProductRepository repository;
    private final PagedResourcesAssembler<ProductCardDTO> assembler;

    public ProductCatalogService(ProductRepository repository, PagedResourcesAssembler<ProductCardDTO> assembler) {
        this.repository = repository;
        this.assembler = assembler;
    }

    public List<ProductCardDTO> findRecent() {
        return repository.findRecentProducts(PageRequest.of(0, RECENT_LIMIT)).stream()
                .map(this::toCard)
                .toList();
    }

    public PagedModel<?> findPage(int page) {
        var request = PageRequest.of(page, PAGE_SIZE);
        if (request.getOffset() > Integer.MAX_VALUE) {
            throw new BadRequestException("O número da página excede o limite da consulta.");
        }
        var products = repository.findCatalogProducts(request).map(this::toCard);
        var self = Link.of(UriComponentsBuilder.fromPath(PRODUCT_PATH + PAGE_PATH)
                .queryParam("page", page)
                .build()
                .toUriString());
        if (products.isEmpty()) {
            return assembler.toEmptyModel(products, ProductCardDTO.class, self);
        }
        return assembler.toModel(products, self);
    }

    public ProductImage findImage(Long id) {
        return repository.findImageByProductId(id)
                .orElseThrow(() -> new ResourceNotFoundException("Imagem de produto não encontrada."));
    }

    private ProductCardDTO toCard(ProductSummary product) {
        String imageUrl = product.imageMediaType() == null ? null : UriComponentsBuilder
                .fromPath(PRODUCT_PATH + IMAGE_PATH).buildAndExpand(product.id()).toUriString();
        return new ProductCardDTO(product.id(), product.name(), product.description(), product.price(), imageUrl);
    }
}
