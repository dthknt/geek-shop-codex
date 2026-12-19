package br.com.erudio.mapper;

import java.util.List;

import br.com.erudio.data.dto.ProductDTO;
import br.com.erudio.model.Product;
import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.ReportingPolicy;

@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.ERROR)
public interface ProductMapper {

    ProductDTO toDto(Product entity);

    @Mapping(target = "id", ignore = true)
    Product toEntity(ProductDTO dto);

    @BeanMapping(ignoreByDefault = true)
    @Mapping(target = "name", source = "name")
    @Mapping(target = "description", source = "description")
    @Mapping(target = "price", source = "price")
    void updateEntity(ProductDTO dto, @MappingTarget Product entity);

    List<ProductDTO> toDtos(List<Product> entities);
}
