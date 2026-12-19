/* Projeta os dados para a vitrine sem carregar o conteúdo binário. */
package br.com.erudio.repository.projection;

import java.math.BigDecimal;

public record ProductSummary(Long id, String name, String description, BigDecimal price, String imageMediaType) {}
