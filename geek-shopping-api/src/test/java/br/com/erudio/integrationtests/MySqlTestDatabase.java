package br.com.erudio.integrationtests;

import org.testcontainers.mysql.MySQLContainer;

public final class MySqlTestDatabase {

    private MySqlTestDatabase() {
    }

    public static MySQLContainer create() {
        return new MySQLContainer("mysql:8.4.13")
                .withConfigurationOverride("mysql-default-conf");
    }
}
