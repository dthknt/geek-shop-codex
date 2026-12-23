package br.com.erudio.services;

import java.util.List;

import br.com.erudio.data.dto.ProductCardDTO;
import br.com.erudio.repository.projection.ProductImage;
import org.springframework.hateoas.PagedModel;

public interface ProductCatalogService {

    List<ProductCardDTO> findRecent();

    PagedModel<?> findPage(int page);

    ProductImage findImage(Long id);
}
