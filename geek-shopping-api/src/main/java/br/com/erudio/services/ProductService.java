package br.com.erudio.services;

import java.util.List;

import br.com.erudio.data.dto.ProductDTO;
import br.com.erudio.exception.BadRequestException;
import br.com.erudio.exception.RequiredObjectIsNullException;
import br.com.erudio.exception.ResourceNotFoundException;
import br.com.erudio.mapper.ProductMapper;
import br.com.erudio.model.Product;
import br.com.erudio.repository.ProductRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class ProductService {

    private static final Logger logger = LoggerFactory.getLogger(ProductService.class);

    private final ProductRepository repository;
    private final ProductMapper mapper;

    public ProductService(ProductRepository repository, ProductMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    public List<ProductDTO> findAll() {
        return mapper.toDtos(repository.findAll(Sort.by("id")));
    }

    public ProductDTO findById(Long id) {
        return mapper.toDto(findProduct(id));
    }

    @Transactional
    public ProductDTO create(ProductDTO product) {
        if (product == null) throw new RequiredObjectIsNullException();
        logger.info("Creating product");
        return mapper.toDto(repository.save(mapper.toEntity(product)));
    }

    @Transactional
    public ProductDTO update(Long id, ProductDTO product) {
        if (product == null) throw new RequiredObjectIsNullException();
        var entity = findProduct(id);
        logger.info("Updating product {}", id);
        entity.setName(product.getName());
        entity.setDescription(product.getDescription());
        entity.setPrice(product.getPrice());
        return mapper.toDto(repository.save(entity));
    }

    @Transactional
    public void delete(Long id) {
        var entity = findProduct(id);
        logger.info("Deleting product {}", id);
        repository.delete(entity);
    }

    private Product findProduct(Long id) {
        if (id == null || id <= 0) throw new BadRequestException("O ID deve ser maior que zero.");
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Produto não encontrado para o ID " + id + "."));
    }
}
