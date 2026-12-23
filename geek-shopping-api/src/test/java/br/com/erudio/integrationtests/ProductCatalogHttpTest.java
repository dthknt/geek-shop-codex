package br.com.erudio.integrationtests;

import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.context.ActiveProfiles;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mysql.MySQLContainer;

import static io.restassured.config.HttpClientConfig.httpClientConfig;
import static io.restassured.config.RestAssuredConfig.config;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.boot.test.context.SpringBootTest.WebEnvironment.RANDOM_PORT;
import static org.springframework.http.MediaType.*;

@SpringBootTest(webEnvironment = RANDOM_PORT)
@ActiveProfiles("local")
@Testcontainers
class ProductCatalogHttpTest extends ProductHttpTestSupport {

    @Container
    @ServiceConnection
    static final MySQLContainer DATABASE = MySqlTestDatabase.create();

    @Test
    void uploadsReadsUpdatesAndDeletesTheSameProduct() {
        byte[] image = png(2, 2);
        var created = upload(product(PRODUCT_NAME), image).post(PRODUCTS + "/with-image")
                .then().statusCode(201).contentType(APPLICATION_JSON_VALUE)
                .body("name", is(PRODUCT_NAME))
                .body("description", is(DESCRIPTION))
                .body("price", is(12.5f))
                .extract();
        String path = URI.create(created.header("Location")).getPath();
        long id = idFrom(path);
        assertThat(created.jsonPath().getLong("id")).isEqualTo(id);
        request().get(path).then().statusCode(200).body("name", is(PRODUCT_NAME));
        assertThat(request().get(path + "/image").then().statusCode(200).contentType(IMAGE_PNG_VALUE)
                .header("X-Content-Type-Options", "nosniff")
                .extract().asByteArray()).containsExactly(image);
        request().accept(IMAGE_PNG_VALUE).get(path + "/image")
                .then().statusCode(200).contentType(IMAGE_PNG_VALUE);
        request().accept("image/*").get(path + "/image")
                .then().statusCode(200).contentType(IMAGE_PNG_VALUE);
        request().accept(IMAGE_JPEG_VALUE).get(path + "/image")
                .then().statusCode(406);
        request().accept(IMAGE_JPEG_VALUE + ", " + APPLICATION_PROBLEM_JSON_VALUE).get(path + "/image")
                .then().statusCode(406).contentType(APPLICATION_PROBLEM_JSON_VALUE)
                .body("status", is(406));
        request().accept("image/png;q=0, image/*;q=1").get(path + "/image")
                .then().statusCode(406);
        assertThat(jdbc.queryForObject("SELECT image_data FROM product WHERE id = ?", byte[].class, id))
                .containsExactly(image);
        assertThat(jdbc.queryForObject("SELECT image_media_type FROM product WHERE id = ?", String.class, id))
                .isEqualTo(IMAGE_PNG_VALUE);

        var createdAt = jdbc.queryForObject("SELECT created_at FROM product WHERE id = ?", LocalDateTime.class, id);
        request().contentType(APPLICATION_JSON_VALUE).body(product("Integração editada"))
                .put(path).then().statusCode(200).body("name", is("Integração editada"));
        assertThat(jdbc.queryForObject("SELECT created_at FROM product WHERE id = ?", LocalDateTime.class, id))
                .isNotNull().isEqualTo(createdAt);
        assertThat(request().get(path + "/image").then().statusCode(200).extract().asByteArray())
                .containsExactly(image);
        request().delete(path).then().statusCode(204).body(is(emptyString()));
        request().get(path).then().statusCode(404).contentType(APPLICATION_JSON_VALUE)
                .body("message", not(emptyOrNullString())).body("details", containsString(path));
        request().get(path + "/image").then().statusCode(404);
    }

    @Test
    void showsStableRecentAndHalOrderWithLegacyAndImageProducts() {
        String imagePath = URI.create(upload(product(PRODUCT_NAME), png(2, 2)).post(PRODUCTS + "/with-image")
                .then().statusCode(201).extract().header("Location")).getPath();
        List<Long> jsonIds = new ArrayList<>();
        for (int index = 0; index < 12; index++) {
            jsonIds.add(idFrom(createJson("Integração JSON " + index)));
        }

        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM product WHERE description = ? AND created_at IS NOT NULL",
                Integer.class, DESCRIPTION)).isEqualTo(13);
        long imageId = idFrom(imagePath);
        long tiedId = jsonIds.getFirst();
        jdbc.update("UPDATE product SET created_at = ? WHERE id IN (?, ?)",
                LocalDateTime.of(2040, 1, 1, 0, 0), imageId, tiedId);
        jdbc.update("UPDATE product SET created_at = ? WHERE description = ? AND id NOT IN (?, ?)",
                LocalDateTime.of(2039, 1, 1, 0, 0), DESCRIPTION, imageId, tiedId);

        var expected = new ArrayList<>(jsonIds.reversed());
        expected.remove(tiedId);
        expected.addFirst(imageId);
        expected.addFirst(tiedId);
        assertThat(recentIds()).containsExactlyElementsOf(expected.subList(0, 4));

        request().contentType(APPLICATION_JSON_VALUE).body(product("Imagem editada")).put(imagePath)
                .then().statusCode(200);
        assertThat(recentIds()).containsExactlyElementsOf(expected.subList(0, 4));

        int count = jdbc.queryForObject("SELECT COUNT(*) FROM product", Integer.class);
        var first = request().accept("application/hal+json").get(PRODUCTS + "/page")
                .then().statusCode(200).contentType("application/hal+json")
                .body("page.number", is(0)).body("page.size", is(12))
                .body("page.totalElements", is(count)).body("page.totalPages", is((count + 11) / 12))
                .body("_links.self.href", containsString("page=0"))
                .body("_links.prev", nullValue())
                .body("_embedded.products[0].imageUrl", nullValue())
                .body("_embedded.products[1].imageUrl", is(imagePath + "/image"))
                .extract().jsonPath();
        assertThat(first.getList("_embedded.products.id", Long.class))
                .containsExactlyElementsOf(expected.subList(0, 12));

        var second = request().accept("application/hal+json").get(first.getString("_links.next.href"))
                .then().statusCode(200)
                .body("page.number", is(1)).body("page.totalElements", is(count))
                .body("_links.prev.href", containsString("page=0")).body("_links.next", nullValue())
                .extract().jsonPath();
        var legacyIds = jdbc.queryForList("SELECT id FROM product WHERE created_at IS NULL ORDER BY id DESC", Long.class);
        assertThat(legacyIds).isNotEmpty();
        var secondPageIds = new ArrayList<>(expected.subList(12, 13));
        secondPageIds.addAll(legacyIds);
        assertThat(second.getList("_embedded.products.id", Long.class)).containsExactlyElementsOf(secondPageIds);
        request().get(PRODUCTS + "/" + legacyIds.getFirst() + "/image").then().statusCode(404);
        request().get(PRODUCTS).then().statusCode(200).contentType(APPLICATION_JSON_VALUE)
                .body("find { it.id == " + imageId + " }.keySet()", containsInAnyOrder("id", "name", "description", "price"))
                .body("find { it.id == " + imageId + " }.price", is(12.5f));
    }

    @Test
    void rejectsInvalidInputWithoutPersistingAnyProduct() {
        upload(product("")).multiPart("image", "product.png", png(2, 2), IMAGE_PNG_VALUE)
                .post(PRODUCTS + "/with-image").then().statusCode(400)
                .contentType(APPLICATION_PROBLEM_JSON_VALUE).body("errors.name", not(emptyOrNullString()));
        upload(product(PRODUCT_NAME)).post(PRODUCTS + "/with-image").then().statusCode(400)
                .contentType(APPLICATION_PROBLEM_JSON_VALUE).body("errors.image", not(emptyOrNullString()));
        upload(product(PRODUCT_NAME), new byte[] {1, 2, 3}).post(PRODUCTS + "/with-image")
                .then().statusCode(400).contentType(APPLICATION_PROBLEM_JSON_VALUE)
                .body("errors.image", not(emptyOrNullString()));
        upload(product(PRODUCT_NAME), png(5000, 4001)).post(PRODUCTS + "/with-image")
                .then().statusCode(400).contentType(APPLICATION_PROBLEM_JSON_VALUE)
                .body("errors.image", containsString("20"));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM product WHERE description = ?", Integer.class, DESCRIPTION))
                .isZero();
        request().queryParam("page", -1).get(PRODUCTS + "/page").then().statusCode(400)
                .contentType(APPLICATION_PROBLEM_JSON_VALUE).body("errors.page", not(emptyOrNullString()));
    }

    @Test
    void rejectsAnImagePastTheMultipartLimitWithoutPersistingIt(@TempDir Path dir) throws Exception {
        byte[] oversized = Arrays.copyOf(png(2, 2), 5 * 1024 * 1024 + 1);
        var file = Files.write(dir.resolve("oversized.png"), oversized);
        upload(product(PRODUCT_NAME))
                .config(config().httpClient(httpClientConfig().setParam("http.protocol.expect-continue", true)))
                .multiPart("image", file.toFile(), IMAGE_PNG_VALUE)
                .post(PRODUCTS + "/with-image").then().statusCode(413)
                .contentType(APPLICATION_PROBLEM_JSON_VALUE).body("errors.image", containsString("5 MB"));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM product WHERE description = ?", Integer.class, DESCRIPTION))
                .isZero();
    }

    @Test
    void publishesTheAdditiveRoutesInOpenApi() {
        request().get("/v3/api-docs").then().statusCode(200)
                .body("paths.'%s/with-image'.post.responses.'201'.headers.Location".formatted(PRODUCTS), notNullValue())
                .body("paths.'%s/with-image'.post.responses.'413'".formatted(PRODUCTS), notNullValue())
                .body("paths.'%s/with-image'.post.tags".formatted(PRODUCTS), hasItem("Product"))
                .body("paths.'%s/recent'.get.responses.'200'".formatted(PRODUCTS), notNullValue())
                .body("paths.'%s/page'.get.responses.keySet()".formatted(PRODUCTS), hasItem("200"))
                .body("paths.'%s/page'.get.responses.'200'.content.'application/hal+json'".formatted(PRODUCTS), notNullValue())
                .body("paths.'%s/{id}/image'.get.responses.'404'".formatted(PRODUCTS), notNullValue())
                .body("paths.'%s/{id}/image'.get.responses.'406'".formatted(PRODUCTS), notNullValue())
                .body("paths.'%s/{id}/image'.get.tags".formatted(PRODUCTS), hasItem("Product"));
    }

    private List<Long> recentIds() {
        return request().get(PRODUCTS + "/recent").then().statusCode(200).contentType(APPLICATION_JSON_VALUE)
                .body("size()", is(4))
                .body("[0].keySet()", hasItems("id", "name", "description", "price", "imageUrl"))
                .body("[0].keySet()", not(hasItems("imageData")))
                .extract().jsonPath().getList("id", Long.class);
    }
}
