package br.com.erudio.integrationtests;

import java.sql.DriverManager;
import java.util.ArrayList;
import java.util.List;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mysql.MySQLContainer;

import static org.assertj.core.api.Assertions.assertThat;

@Testcontainers
class ProductMigrationTest {

    @Container
    static final MySQLContainer DATABASE = MySqlTestDatabase.create();

    @Test
    void upgradesV2WithoutChangingLegacyProducts() throws Exception {
        var v2 = Flyway.configure().dataSource(DATABASE.getJdbcUrl(), DATABASE.getUsername(), DATABASE.getPassword())
                .target("2").load();
        v2.migrate();
        assertThat(v2.info().current().getVersion().getVersion()).isEqualTo("2");

        try (var connection = DriverManager.getConnection(
                DATABASE.getJdbcUrl(), DATABASE.getUsername(), DATABASE.getPassword());
             var statement = connection.createStatement()) {
            statement.executeUpdate("""
                    INSERT INTO product (name, description, price)
                    VALUES ('Produto anterior à V3', 'Descrição preservada', 12345678901234567890.12)
                    """);
            var before = new ArrayList<List<String>>();
            try (var rows = statement.executeQuery("SELECT id, name, description, price FROM product ORDER BY id")) {
                while (rows.next()) {
                    before.add(List.of(rows.getString(1), rows.getString(2), rows.getString(3), rows.getString(4)));
                }
            }
            assertThat(before).anySatisfy(row -> assertThat(row).contains("Produto anterior à V3", "12345678901234567890.12"));

            var latest = Flyway.configure().dataSource(DATABASE.getJdbcUrl(), DATABASE.getUsername(), DATABASE.getPassword())
                    .load();
            latest.migrate();
            assertThat(latest.info().pending()).isEmpty();
            assertThat(latest.info().applied()).anySatisfy(migration ->
                    assertThat(migration.getVersion().getVersion()).isEqualTo("3"));
            var after = new ArrayList<List<String>>();
            try (var rows = statement.executeQuery("""
                    SELECT id, name, description, price, image_data, image_media_type, created_at
                    FROM product ORDER BY id
                    """)) {
                while (rows.next()) {
                    after.add(List.of(rows.getString(1), rows.getString(2), rows.getString(3), rows.getString(4)));
                    assertThat(rows.getBytes("image_data")).isNull();
                    assertThat(rows.getString("image_media_type")).isNull();
                    assertThat(rows.getTimestamp("created_at")).isNull();
                }
            }
            assertThat(after).containsExactlyElementsOf(before);
        }
    }
}
