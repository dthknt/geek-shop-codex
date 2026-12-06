package br.com.erudio.mapper;

import java.util.List;

import br.com.erudio.data.dto.ProductDTO;
import br.com.erudio.model.Product;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;

@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.ERROR)
public interface ProductMapper {

    ProductDTO toDto(Product entity);

    @Mapping(target = "id", ignore = true)
    Product toEntity(ProductDTO dto);

    List<ProductDTO> toDtos(List<Product> entities);
}
