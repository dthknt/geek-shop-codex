package br.com.erudio.services.impl;

import java.util.List;

import br.com.erudio.config.ProductRoutes;
import br.com.erudio.data.dto.ProductCardDTO;
import br.com.erudio.exception.BadRequestException;
import br.com.erudio.exception.ResourceNotFoundException;
import br.com.erudio.repository.ProductRepository;
import br.com.erudio.repository.projection.ProductImage;
import br.com.erudio.repository.projection.ProductSummary;
import br.com.erudio.services.ProductCatalogService;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.web.PagedResourcesAssembler;
import org.springframework.hateoas.Link;
import org.springframework.hateoas.PagedModel;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.UriComponentsBuilder;

@Service
@Transactional(readOnly = true)
public class ProductCatalogServiceImpl implements ProductCatalogService {

    private static final int RECENT_LIMIT = 4;
    private static final int PAGE_SIZE = 12;

    private final ProductRepository repository;
    private final PagedResourcesAssembler<ProductCardDTO> assembler;

    public ProductCatalogServiceImpl(ProductRepository repository, PagedResourcesAssembler<ProductCardDTO> assembler) {
        this.repository = repository;
        this.assembler = assembler;
    }

    @Override
    public List<ProductCardDTO> findRecent() {
        return repository.findRecentProducts(PageRequest.of(0, RECENT_LIMIT)).stream()
                .map(this::toCard)
                .toList();
    }

    @Override
    public PagedModel<?> findPage(int page) {
        var request = PageRequest.of(page, PAGE_SIZE);
        if (request.getOffset() > Integer.MAX_VALUE) {
            throw new BadRequestException("O número da página excede o limite da consulta.");
        }
        var products = repository.findCatalogProducts(request).map(this::toCard);
        var self = Link.of(UriComponentsBuilder.fromPath(ProductRoutes.ROOT + ProductRoutes.PAGE)
                .queryParam("page", page)
                .build()
                .toUriString());
        if (products.isEmpty()) {
            return assembler.toEmptyModel(products, ProductCardDTO.class, self);
        }
        return assembler.toModel(products, self);
    }

    @Override
    public ProductImage findImage(Long id) {
        return repository.findImageByProductId(id)
                .orElseThrow(() -> new ResourceNotFoundException("Imagem de produto não encontrada."));
    }

    private ProductCardDTO toCard(ProductSummary product) {
        String imageUrl = product.imageMediaType() == null ? null : UriComponentsBuilder
                .fromPath(ProductRoutes.ROOT + ProductRoutes.IMAGE).buildAndExpand(product.id()).toUriString();
        return new ProductCardDTO(product.id(), product.name(), product.description(), product.price(), imageUrl);
    }
}
