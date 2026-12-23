package br.com.erudio.integrationtests;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.context.ActiveProfiles;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mysql.MySQLContainer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.boot.test.context.SpringBootTest.WebEnvironment.RANDOM_PORT;
import static org.springframework.http.MediaType.IMAGE_PNG_VALUE;

@SpringBootTest(webEnvironment = RANDOM_PORT)
@ActiveProfiles("integration")
@Testcontainers
class ProductNonLocalHttpTest extends ProductHttpTestSupport {

    @Container
    @ServiceConnection
    static final MySQLContainer DATABASE = MySqlTestDatabase.create();

    @Test
    void deniesUploadsAndStillServesCatalogAndExistingImages() {
        String path = createJson(PRODUCT_NAME);
        byte[] image = png(2, 2);
        jdbc.update("UPDATE product SET image_data = ?, image_media_type = ? WHERE id = ?",
                image, IMAGE_PNG_VALUE, idFrom(path));

        upload(product("Upload indisponível"), image).post(PRODUCTS + "/with-image")
                .then().statusCode(405);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM product WHERE description = ?", Integer.class, DESCRIPTION))
                .isEqualTo(1);
        request().get("/v3/api-docs").then().statusCode(200)
                .body("paths.'%s/with-image'".formatted(PRODUCTS), nullValue());
        request().get(PRODUCTS + "/recent").then().statusCode(200)
                .body("[0].name", is(PRODUCT_NAME)).body("[0].imageUrl", is(path + "/image"));
        request().accept("application/hal+json").get(PRODUCTS + "/page").then().statusCode(200)
                .body("_embedded.products[0].name", is(PRODUCT_NAME));
        assertThat(request().get(path + "/image").then().statusCode(200).contentType(IMAGE_PNG_VALUE)
                .extract().asByteArray()).containsExactly(image);
    }
}
