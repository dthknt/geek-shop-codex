/* Representa uma falha de validação associada ao campo de imagem do produto. */
package br.com.erudio.exception;

import org.springframework.http.HttpStatus;

public class InvalidProductImageException extends RuntimeException {

    private final HttpStatus status;

    public InvalidProductImageException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
