/* Define o contrato multipart e as respostas do cadastro com imagem. */
package br.com.erudio.controllers.docs;

import br.com.erudio.data.dto.ProductDTO;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.headers.Header;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.multipart.MultipartFile;

public interface ProductUploadControllerDocs {

    @Operation(summary = "Cadastra um produto com imagem",
            description = "Envie os dados na parte product como application/json e a imagem JPEG, PNG estático ou WebP "
                    + "na parte image, com até 5 MB e 20 megapixels no total dos quadros. "
                    + "Operação disponível no perfil local.")
    @ApiResponse(responseCode = "201", description = "Produto cadastrado",
            headers = @Header(name = HttpHeaders.LOCATION, schema = @Schema(type = "string", format = "uri")))
    @ApiResponse(responseCode = "400", description = "Dados ou imagem inválidos. Falhas de imagem usam errors.image.",
            content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE,
                    schema = @Schema(implementation = ProblemDetail.class)))
    @ApiResponse(responseCode = "413", description = "Imagem acima do limite permitido em errors.image",
            content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE,
                    schema = @Schema(implementation = ProblemDetail.class)))
    ResponseEntity<ProductDTO> createWithImage(@RequestPart("product") @Valid ProductDTO product,
                                               @Parameter(required = true)
                                               @RequestPart(value = "image", required = false) MultipartFile image);
}
