package br.com.erudio.controllers.docs;

import java.util.List;

import br.com.erudio.data.dto.ProductDTO;
import br.com.erudio.exception.ExceptionResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.headers.Header;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;

public interface ProductControllerDocs {

    @Operation(
            summary = "Lista os produtos",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Sucesso",
                            content = @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                                array = @ArraySchema(schema = @Schema(implementation = ProductDTO.class)))),
                    @ApiResponse(responseCode = "400", description = "Requisição inválida",
                            content = {
                                    @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE,
                                            schema = @Schema(implementation = ProblemDetail.class)),
                                    @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                                            schema = @Schema(implementation = ExceptionResponse.class))}),
                    @ApiResponse(responseCode = "500", description = "Erro interno do servidor",
                            content = @Content(schema = @Schema(implementation = ExceptionResponse.class)))
            }
    )
    List<ProductDTO> findAll();

    @Operation(
            summary = "Busca um produto pelo ID",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Sucesso",
                            content = @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                                schema = @Schema(implementation = ProductDTO.class))),
                    @ApiResponse(responseCode = "400", description = "Requisição inválida",
                            content = {
                                    @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE,
                                            schema = @Schema(implementation = ProblemDetail.class)),
                                    @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                                            schema = @Schema(implementation = ExceptionResponse.class))}),
                    @ApiResponse(responseCode = "404", description = "Produto não encontrado",
                            content = @Content(schema = @Schema(implementation = ExceptionResponse.class))),
                    @ApiResponse(responseCode = "500", description = "Erro interno do servidor",
                            content = @Content(schema = @Schema(implementation = ExceptionResponse.class)))
            }
    )
    ProductDTO findById(@PathVariable("id") @Positive(message = "O ID deve ser maior que zero.") Long id);

    @Operation(
            summary = "Cadastra um produto",
            responses = {
                    @ApiResponse(responseCode = "201", description = "Produto cadastrado",
                            headers = @Header(name = "Location", schema = @Schema(type = "string", format = "uri")),
                            content = @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                                schema = @Schema(implementation = ProductDTO.class))),
                    @ApiResponse(responseCode = "400", description = "Requisição inválida",
                            content = {
                                    @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE,
                                            schema = @Schema(implementation = ProblemDetail.class)),
                                    @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                                            schema = @Schema(implementation = ExceptionResponse.class))}),
                    @ApiResponse(responseCode = "500", description = "Erro interno do servidor",
                            content = @Content(schema = @Schema(implementation = ExceptionResponse.class)))
            }
    )
    ResponseEntity<ProductDTO> create(@RequestBody @Valid ProductDTO product);

    @Operation(
            summary = "Atualiza um produto",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Sucesso",
                            content = @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                                schema = @Schema(implementation = ProductDTO.class))),
                    @ApiResponse(responseCode = "400", description = "Requisição inválida",
                            content = {
                                    @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE,
                                            schema = @Schema(implementation = ProblemDetail.class)),
                                    @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                                            schema = @Schema(implementation = ExceptionResponse.class))}),
                    @ApiResponse(responseCode = "404", description = "Produto não encontrado",
                            content = @Content(schema = @Schema(implementation = ExceptionResponse.class))),
                    @ApiResponse(responseCode = "500", description = "Erro interno do servidor",
                            content = @Content(schema = @Schema(implementation = ExceptionResponse.class)))
            }
    )
    ProductDTO update(
            @PathVariable("id") @Positive(message = "O ID deve ser maior que zero.") Long id,
            @RequestBody @Valid ProductDTO product);

    @Operation(
            summary = "Exclui um produto",
            responses = {
                    @ApiResponse(responseCode = "204", description = "Produto excluído",
                            content = @Content),
                    @ApiResponse(responseCode = "400", description = "Requisição inválida",
                            content = {
                                    @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE,
                                            schema = @Schema(implementation = ProblemDetail.class)),
                                    @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                                            schema = @Schema(implementation = ExceptionResponse.class))}),
                    @ApiResponse(responseCode = "404", description = "Produto não encontrado",
                            content = @Content(schema = @Schema(implementation = ExceptionResponse.class))),
                    @ApiResponse(responseCode = "500", description = "Erro interno do servidor",
                            content = @Content(schema = @Schema(implementation = ExceptionResponse.class)))
            }
    )
    ResponseEntity<Void> delete(@PathVariable("id") @Positive(message = "O ID deve ser maior que zero.") Long id);
}
