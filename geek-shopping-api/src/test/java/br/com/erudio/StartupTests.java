package br.com.erudio;

import br.com.erudio.integrationtests.MySqlTestDatabase;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mysql.MySQLContainer;

@SpringBootTest
@Testcontainers(disabledWithoutDocker = true)
class StartupTests {

    @Container
    @ServiceConnection
    static MySQLContainer database = MySqlTestDatabase.create();

    @Test
    void contextLoads() {
    }
}
