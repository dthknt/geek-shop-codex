/* Documenta as rotas de leitura e as restrições de entrada do catálogo. */
package br.com.erudio.controllers.docs;

import java.util.List;

import br.com.erudio.data.dto.ProductCardDTO;
import br.com.erudio.exception.ExceptionResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import org.springframework.hateoas.PagedModel;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;

public interface ProductCatalogControllerDocs {

    @Operation(summary = "Lista até quatro produtos recentes")
    List<ProductCardDTO> findRecent();

    @Operation(summary = "Lista todos os produtos em páginas de 12 itens",
            description = "A numeração começa em zero. A resposta HAL inclui metadados e links de navegação.")
    @ApiResponse(responseCode = "400", description = "Número de página inválido")
    PagedModel<?> findPage(@RequestParam(name = "page", defaultValue = "0")
                           @PositiveOrZero(message = "A página deve ser maior ou igual a zero.") int page);

    @Operation(summary = "Consulta a imagem de um produto")
    @ApiResponse(responseCode = "200", description = "Imagem do produto", content = {
            @Content(mediaType = "image/jpeg", schema = @Schema(type = "string", format = "binary")),
            @Content(mediaType = "image/png", schema = @Schema(type = "string", format = "binary")),
            @Content(mediaType = "image/webp", schema = @Schema(type = "string", format = "binary"))
    })
    @ApiResponse(responseCode = "404", description = "Imagem não encontrada",
            content = @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                    schema = @Schema(implementation = ExceptionResponse.class)))
    ResponseEntity<byte[]> findImage(
            @PathVariable("id") @Positive(message = "O ID deve ser maior que zero.") Long id);
}
