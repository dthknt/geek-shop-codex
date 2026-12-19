package br.com.erudio.services.impl;

import java.util.List;

import br.com.erudio.data.dto.ProductDTO;
import br.com.erudio.exception.BadRequestException;
import br.com.erudio.exception.RequiredObjectIsNullException;
import br.com.erudio.exception.ResourceNotFoundException;
import br.com.erudio.mapper.ProductMapper;
import br.com.erudio.model.Product;
import br.com.erudio.repository.ProductRepository;
import br.com.erudio.services.ProductService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@Transactional(readOnly = true)
public class ProductServiceImpl implements ProductService {

    private static final Logger logger = LoggerFactory.getLogger(ProductServiceImpl.class);

    private final ProductRepository repository;
    private final ProductMapper mapper;

    public ProductServiceImpl(ProductRepository repository, ProductMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    @Override
    public List<ProductDTO> findAll() {
        return repository.findLegacyProducts();
    }

    @Override
    public ProductDTO findById(Long id) {
        return mapper.toDto(findProduct(id));
    }

    @Override
    @Transactional
    public ProductDTO create(ProductDTO product) {
        var entity = newProduct(product);
        logger.info("Creating product");
        return mapper.toDto(repository.save(entity));
    }

    @Override
    @Transactional
    public ProductDTO createWithImage(ProductDTO product, MultipartFile image) {
        var entity = newProduct(product);
        var productImage = ProductImageReader.read(image);
        entity.attachImage(productImage.data(), productImage.mediaType());
        logger.info("Creating product with image");
        return mapper.toDto(repository.save(entity));
    }

    @Override
    @Transactional
    public ProductDTO update(Long id, ProductDTO product) {
        if (product == null) throw new RequiredObjectIsNullException();
        var entity = findProduct(id);
        logger.info("Updating product {}", id);
        mapper.updateEntity(product, entity);
        return mapper.toDto(repository.save(entity));
    }

    @Override
    @Transactional
    public void delete(Long id) {
        var entity = findProduct(id);
        logger.info("Deleting product {}", id);
        repository.delete(entity);
    }

    private Product newProduct(ProductDTO product) {
        if (product == null) throw new RequiredObjectIsNullException();
        return mapper.toEntity(product);
    }

    private Product findProduct(Long id) {
        if (id == null || id <= 0) throw new BadRequestException("O ID deve ser maior que zero.");
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Produto não encontrado para o ID " + id + "."));
    }
}
