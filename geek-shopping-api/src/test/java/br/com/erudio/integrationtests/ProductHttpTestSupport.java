package br.com.erudio.integrationtests;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.URI;
import javax.imageio.ImageIO;

import io.restassured.builder.MultiPartSpecBuilder;
import io.restassured.specification.RequestSpecification;
import org.junit.jupiter.api.AfterEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;

import static io.restassured.RestAssured.given;
import static org.springframework.http.MediaType.APPLICATION_JSON_VALUE;
import static org.springframework.http.MediaType.IMAGE_PNG_VALUE;

abstract class ProductHttpTestSupport {

    static final String PRODUCTS = "/api/product/v1";
    static final String PRODUCT_NAME = "Integração HTTP";
    static final String DESCRIPTION = "Descrição da integração";

    @LocalServerPort
    private int port;

    @Autowired
    JdbcTemplate jdbc;

    @AfterEach
    void deleteScenarioProducts() {
        jdbc.update("DELETE FROM product WHERE description = ?", DESCRIPTION);
    }

    RequestSpecification request() {
        return given().port(port);
    }

    RequestSpecification upload(String product) {
        return request().multiPart(new MultiPartSpecBuilder(product)
                .controlName("product").mimeType(APPLICATION_JSON_VALUE).charset("UTF-8").build());
    }

    RequestSpecification upload(String product, byte[] image) {
        return upload(product).multiPart("image", "product.png", image, IMAGE_PNG_VALUE);
    }

    String product(String name) {
        return """
                {"name":"%s","description":"%s","price":12.50}
                """.formatted(name, DESCRIPTION);
    }

    String createJson(String name) {
        String location = request().contentType(APPLICATION_JSON_VALUE).body(product(name))
                .post(PRODUCTS)
                .then().statusCode(201).extract().header("Location");
        return URI.create(location).getPath();
    }

    long idFrom(String productPath) {
        return Long.parseLong(productPath.substring(productPath.lastIndexOf('/') + 1));
    }

    static byte[] png(int width, int height) {
        try (var output = new ByteArrayOutputStream()) {
            ImageIO.write(new BufferedImage(width, height, BufferedImage.TYPE_BYTE_BINARY), "png", output);
            return output.toByteArray();
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
    }
}
