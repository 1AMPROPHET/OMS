package com.oms.backend.init;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.HashSet;
import java.util.Set;

/**
 * 物料表结构升级：兼容旧库，保留原有数据。
 * 新增需求日期字段 required_date。
 */
@Component
@Order(2)
@RequiredArgsConstructor
public class MaterialSchemaInitializer implements ApplicationRunner {

    private final DataSource dataSource;

    @Override
    public void run(ApplicationArguments args) throws SQLException {
        try (Connection connection = dataSource.getConnection()) {
            Set<String> columns = readColumns(connection, "materials");
            if (columns.isEmpty() || columns.contains("required_date")) {
                return;
            }
            try (Statement statement = connection.createStatement()) {
                statement.execute(
                        "ALTER TABLE materials ADD COLUMN required_date TEXT NOT NULL DEFAULT ''");
            }
        }
    }

    private Set<String> readColumns(Connection connection, String table) throws SQLException {
        Set<String> columns = new HashSet<>();
        try (PreparedStatement statement =
                     connection.prepareStatement("PRAGMA table_info(" + table + ")");
             ResultSet resultSet = statement.executeQuery()) {
            while (resultSet.next()) {
                columns.add(resultSet.getString("name"));
            }
        }
        return columns;
    }
}
