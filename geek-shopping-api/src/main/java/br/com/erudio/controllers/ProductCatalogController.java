/* Expõe as leituras do catálogo usadas pelos cards da Home. */
package br.com.erudio.controllers;

import java.util.List;

import br.com.erudio.controllers.docs.ProductCatalogControllerDocs;
import br.com.erudio.data.dto.ProductCardDTO;
import br.com.erudio.services.ProductCatalogService;
import org.springframework.hateoas.MediaTypes;
import org.springframework.hateoas.PagedModel;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ProductCatalogService.PRODUCT_PATH)
public class ProductCatalogController implements ProductCatalogControllerDocs {

    private final ProductCatalogService service;

    public ProductCatalogController(ProductCatalogService service) {
        this.service = service;
    }

    @Override
    @GetMapping(value = "/recent", produces = MediaType.APPLICATION_JSON_VALUE)
    public List<ProductCardDTO> findRecent() {
        return service.findRecent();
    }

    @Override
    @GetMapping(value = ProductCatalogService.PAGE_PATH,
            produces = {MediaTypes.HAL_JSON_VALUE, MediaType.APPLICATION_JSON_VALUE})
    public PagedModel<?> findPage(int page) {
        return service.findPage(page);
    }

    @Override
    @GetMapping(ProductCatalogService.IMAGE_PATH)
    public ResponseEntity<byte[]> findImage(Long id) {
        var image = service.findImage(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(image.mediaType()))
                .header("X-Content-Type-Options", "nosniff")
                .body(image.data());
    }
}
