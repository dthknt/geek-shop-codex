/* Agrupa os bytes e o tipo de mídia da imagem do produto. */
package br.com.erudio.repository.projection;

public record ProductImage(byte[] data, String mediaType) {}
