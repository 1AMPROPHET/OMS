package com.oms.backend.init;

import com.oms.backend.common.IdGenerator;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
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
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * 主键升级：把订单、账号、角色表的数据 ID 统一迁移为 16 位随机数字字符串。
 * 通过重建表并逐行复制的方式保留全部现有数据，账号 role 仍引用角色 code，关联关系不变。
 */
@Component
@Order(2)
@RequiredArgsConstructor
public class IdMigrationInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(IdMigrationInitializer.class);

    private final DataSource dataSource;

    @Override
    public void run(ApplicationArguments args) throws SQLException {
        try (Connection connection = dataSource.getConnection()) {
            boolean autoCommit = connection.getAutoCommit();
            connection.setAutoCommit(false);
            try {
                migrateOrders(connection);
                migrateUsers(connection);
                migrateRoles(connection);
                connection.commit();
            } catch (SQLException | RuntimeException error) {
                connection.rollback();
                throw error;
            } finally {
                connection.setAutoCommit(autoCommit);
            }
        }
    }

    private void migrateOrders(Connection connection) throws SQLException {
        if (!needsIdMigration(connection, "orders")) {
            return;
        }
        log.info("Migrating orders.id to 16-digit random string");
        execute(connection, "ALTER TABLE orders RENAME TO orders_legacy");
        execute(connection, """
                CREATE TABLE orders (
                    id            TEXT    PRIMARY KEY,
                    order_code    TEXT    NOT NULL,
                    line_no       TEXT    NOT NULL,
                    work_code     TEXT    NOT NULL DEFAULT '',
                    promised_date TEXT    NOT NULL DEFAULT '',
                    customer      TEXT    NOT NULL DEFAULT '',
                    order_type    TEXT    NOT NULL DEFAULT 'LY',
                    created_at    TEXT,
                    updated_at    TEXT
                )
                """);
        Set<String> usedIds = new HashSet<>();
        List<Object[]> rows = new ArrayList<>();
        try (Statement statement = connection.createStatement();
             ResultSet resultSet = statement.executeQuery("""
                     SELECT order_code, line_no, work_code, promised_date, customer, order_type, created_at, updated_at
                     FROM orders_legacy
                     """)) {
            while (resultSet.next()) {
                rows.add(new Object[]{
                        nextUniqueId(usedIds),
                        nullToEmpty(resultSet.getString("order_code")),
                        nullToEmpty(resultSet.getString("line_no")),
                        nullToEmpty(resultSet.getString("work_code")),
                        nullToEmpty(resultSet.getString("promised_date")),
                        nullToEmpty(resultSet.getString("customer")),
                        nullToEmpty(resultSet.getString("order_type")),
                        resultSet.getString("created_at"),
                        resultSet.getString("updated_at")
                });
            }
        }
        try (PreparedStatement statement = connection.prepareStatement("""
                INSERT INTO orders (id, order_code, line_no, work_code, promised_date, customer, order_type, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """)) {
            for (Object[] row : rows) {
                setRow(statement, row);
                statement.addBatch();
            }
            statement.executeBatch();
        }
        execute(connection, "DROP TABLE orders_legacy");
        execute(connection, "CREATE INDEX IF NOT EXISTS idx_orders_order_code ON orders (order_code)");
        try {
            execute(connection, "CREATE UNIQUE INDEX IF NOT EXISTS uk_orders_code_line"
                    + " ON orders (order_code, line_no)");
        } catch (SQLException error) {
            log.warn("Skip creating unique index uk_orders_code_line: {}", error.getMessage());
        }
    }

    private void migrateUsers(Connection connection) throws SQLException {
        if (!needsIdMigration(connection, "users")) {
            return;
        }
        log.info("Migrating users.id to 16-digit random string");
        execute(connection, "ALTER TABLE users RENAME TO users_legacy");
        execute(connection, """
                CREATE TABLE users (
                    id            TEXT    PRIMARY KEY,
                    username      TEXT    NOT NULL UNIQUE,
                    password      TEXT    NOT NULL,
                    role          TEXT    NOT NULL DEFAULT 'ADMIN',
                    avatar        TEXT,
                    email         TEXT,
                    department    TEXT,
                    job_title     TEXT,
                    status        TEXT,
                    location      TEXT,
                    joined_at     TEXT,
                    last_login_at TEXT,
                    created_at    TEXT,
                    updated_at    TEXT
                )
                """);
        Set<String> usedIds = new HashSet<>();
        List<Object[]> rows = new ArrayList<>();
        try (Statement statement = connection.createStatement();
             ResultSet resultSet = statement.executeQuery("""
                     SELECT username, password, role, avatar, email, department, job_title,
                            status, location, joined_at, last_login_at, created_at, updated_at
                     FROM users_legacy
                     """)) {
            while (resultSet.next()) {
                rows.add(new Object[]{
                        nextUniqueId(usedIds),
                        nullToEmpty(resultSet.getString("username")),
                        nullToEmpty(resultSet.getString("password")),
                        nullToEmpty(resultSet.getString("role")),
                        resultSet.getString("avatar"),
                        resultSet.getString("email"),
                        resultSet.getString("department"),
                        resultSet.getString("job_title"),
                        resultSet.getString("status"),
                        resultSet.getString("location"),
                        resultSet.getString("joined_at"),
                        resultSet.getString("last_login_at"),
                        resultSet.getString("created_at"),
                        resultSet.getString("updated_at")
                });
            }
        }
        try (PreparedStatement statement = connection.prepareStatement("""
                INSERT INTO users (id, username, password, role, avatar, email, department, job_title,
                                   status, location, joined_at, last_login_at, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """)) {
            for (Object[] row : rows) {
                setRow(statement, row);
                statement.addBatch();
            }
            statement.executeBatch();
        }
        execute(connection, "DROP TABLE users_legacy");
    }

    private void migrateRoles(Connection connection) throws SQLException {
        if (!needsIdMigration(connection, "roles")) {
            return;
        }
        log.info("Migrating roles.id to 16-digit random string");
        execute(connection, "ALTER TABLE roles RENAME TO roles_legacy");
        execute(connection, """
                CREATE TABLE roles (
                    id          TEXT    PRIMARY KEY,
                    code        TEXT    NOT NULL UNIQUE,
                    name        TEXT    NOT NULL DEFAULT '',
                    description TEXT    NOT NULL DEFAULT '',
                    menus       TEXT    NOT NULL DEFAULT '',
                    built_in    BOOLEAN NOT NULL DEFAULT FALSE,
                    created_at  TEXT,
                    updated_at  TEXT
                )
                """);
        Set<String> usedIds = new HashSet<>();
        List<Object[]> rows = new ArrayList<>();
        try (Statement statement = connection.createStatement();
             ResultSet resultSet = statement.executeQuery("""
                     SELECT code, name, description, menus, built_in, created_at, updated_at
                     FROM roles_legacy
                     """)) {
            while (resultSet.next()) {
                rows.add(new Object[]{
                        nextUniqueId(usedIds),
                        nullToEmpty(resultSet.getString("code")),
                        nullToEmpty(resultSet.getString("name")),
                        nullToEmpty(resultSet.getString("description")),
                        nullToEmpty(resultSet.getString("menus")),
                        resultSet.getInt("built_in"),
                        resultSet.getString("created_at"),
                        resultSet.getString("updated_at")
                });
            }
        }
        try (PreparedStatement statement = connection.prepareStatement("""
                INSERT INTO roles (id, code, name, description, menus, built_in, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """)) {
            for (Object[] row : rows) {
                statement.setString(1, (String) row[0]);
                statement.setString(2, (String) row[1]);
                statement.setString(3, (String) row[2]);
                statement.setString(4, (String) row[3]);
                statement.setString(5, (String) row[4]);
                statement.setBoolean(6, ((Integer) row[5]) != 0);
                statement.setString(7, (String) row[6]);
                statement.setString(8, (String) row[7]);
                statement.addBatch();
            }
            statement.executeBatch();
        }
        execute(connection, "DROP TABLE roles_legacy");
    }

    /** 判断表的 id 列是否需要迁移为 TEXT 主键 */
    private boolean needsIdMigration(Connection connection, String table) throws SQLException {
        boolean exists = false;
        String idType = null;
        try (ResultSet resultSet = connection.getMetaData().getColumns(null, null, table, null)) {
            while (resultSet.next()) {
                exists = true;
                if ("id".equalsIgnoreCase(resultSet.getString("COLUMN_NAME"))) {
                    idType = resultSet.getString("TYPE_NAME");
                }
            }
        }
        if (!exists) {
            return false;
        }
        if (idType == null) {
            // 表存在但没有 id 列（如旧角色表以 code 为主键）时需要迁移
            return true;
        }
        boolean idIsPrimaryKey = false;
        try (ResultSet resultSet = connection.getMetaData().getPrimaryKeys(null, null, table)) {
            while (resultSet.next()) {
                if ("id".equalsIgnoreCase(resultSet.getString("COLUMN_NAME"))) {
                    idIsPrimaryKey = true;
                }
            }
        }
        return !"TEXT".equalsIgnoreCase(idType) || !idIsPrimaryKey;
    }

    private String nextUniqueId(Set<String> usedIds) {
        String id = IdGenerator.nextId();
        while (!usedIds.add(id)) {
            id = IdGenerator.nextId();
        }
        return id;
    }

    private void setRow(PreparedStatement statement, Object[] row) throws SQLException {
        for (int index = 0; index < row.length; index++) {
            Object value = row[index];
            if (value == null) {
                statement.setNull(index + 1, java.sql.Types.VARCHAR);
            } else if (value instanceof Integer number) {
                statement.setInt(index + 1, number);
            } else {
                statement.setString(index + 1, value.toString());
            }
        }
    }

    private void execute(Connection connection, String sql) throws SQLException {
        try (Statement statement = connection.createStatement()) {
            statement.execute(sql);
        }
    }

    private String nullToEmpty(String value) {
        return value == null ? "" : value;
    }
}
