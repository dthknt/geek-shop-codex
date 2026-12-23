/* Habilita o cadastro com imagem somente no perfil local de desenvolvimento. */
package br.com.erudio.controllers;

import br.com.erudio.config.ProductRoutes;
import br.com.erudio.controllers.docs.ProductUploadControllerDocs;
import br.com.erudio.data.dto.ProductDTO;
import br.com.erudio.services.ProductService;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.context.annotation.Profile;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@Profile("local")
@RequestMapping(ProductRoutes.ROOT)
@Tag(name = "Product")
public class ProductUploadController implements ProductUploadControllerDocs {

    private final ProductService service;

    public ProductUploadController(ProductService service) {
        this.service = service;
    }

    @Override
    @PostMapping(value = "/with-image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE,
            produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ProductDTO> createWithImage(ProductDTO product, MultipartFile image) {
        var created = service.createWithImage(product, image);
        var location = ServletUriComponentsBuilder.fromCurrentContextPath()
                .path(ProductRoutes.ROOT + "/{id}")
                .buildAndExpand(created.getId()).toUri();
        return ResponseEntity.created(location).body(created);
    }
}
