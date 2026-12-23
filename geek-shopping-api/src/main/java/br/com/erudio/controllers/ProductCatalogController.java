/* Expõe as leituras do catálogo usadas pelos cards da Home. */
package br.com.erudio.controllers;

import java.util.Comparator;
import java.util.List;

import br.com.erudio.config.ProductRoutes;
import br.com.erudio.controllers.docs.ProductCatalogControllerDocs;
import br.com.erudio.data.dto.ProductCardDTO;
import br.com.erudio.services.ProductCatalogService;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.hateoas.MediaTypes;
import org.springframework.hateoas.PagedModel;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.HttpMediaTypeNotAcceptableException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ProductRoutes.ROOT)
@Tag(name = "Product")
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
    @GetMapping(value = ProductRoutes.PAGE,
            produces = {MediaTypes.HAL_JSON_VALUE, MediaType.APPLICATION_JSON_VALUE})
    public PagedModel<?> findPage(int page) {
        return service.findPage(page);
    }

    @Override
    @GetMapping(value = ProductRoutes.IMAGE,
            produces = {MediaType.IMAGE_JPEG_VALUE, MediaType.IMAGE_PNG_VALUE, IMAGE_WEBP_VALUE})
    public ResponseEntity<byte[]> findImage(Long id, HttpHeaders headers) throws HttpMediaTypeNotAcceptableException {
        var image = service.findImage(id);
        var imageType = MediaType.parseMediaType(image.mediaType());
        if (!acceptsImage(headers.getAccept(), imageType)) {
            throw new HttpMediaTypeNotAcceptableException(List.of(imageType));
        }
        return ResponseEntity.ok()
                .contentType(imageType)
                .varyBy(HttpHeaders.ACCEPT)
                .header("X-Content-Type-Options", "nosniff")
                .body(image.data());
    }

    private boolean acceptsImage(List<MediaType> accept, MediaType imageType) {
        return accept.isEmpty() || accept.stream()
                .filter(candidate -> candidate.includes(imageType))
                .filter(candidate -> imageType.getParameters().entrySet()
                        .containsAll(candidate.removeQualityValue().getParameters().entrySet()))
                .max(Comparator.comparingInt((MediaType candidate) ->
                                candidate.isWildcardType() ? 0 : candidate.isWildcardSubtype() ? 1 : 2)
                        .thenComparingDouble(MediaType::getQualityValue))
                .map(candidate -> candidate.getQualityValue() > 0)
                .orElse(false);
    }
}
