package br.com.erudio.services;

import java.util.List;

import br.com.erudio.data.dto.ProductDTO;
import org.springframework.web.multipart.MultipartFile;

public interface ProductService {

    List<ProductDTO> findAll();

    ProductDTO findById(Long id);

    ProductDTO create(ProductDTO product);

    ProductDTO createWithImage(ProductDTO product, MultipartFile image);

    ProductDTO update(Long id, ProductDTO product);

    void delete(Long id);
}
