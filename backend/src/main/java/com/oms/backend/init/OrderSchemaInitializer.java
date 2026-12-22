package com.oms.backend.init;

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
import java.util.HashSet;
import java.util.Set;

/**
 * 订单表结构升级：兼容旧库，保留原有数据。
 * 旧表字段 order_line 重命名为 line_no，并补齐承诺日期、客户等新增字段。
 */
@Component
@Order(1)
@RequiredArgsConstructor
public class OrderSchemaInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(OrderSchemaInitializer.class);

    private final DataSource dataSource;

    @Override
    public void run(ApplicationArguments args) throws SQLException {
        try (Connection connection = dataSource.getConnection()) {
            Set<String> columns = readColumns(connection, "orders");
            if (columns.isEmpty()) {
                return;
            }
            try (Statement statement = connection.createStatement()) {
                if (columns.contains("order_line") && !columns.contains("line_no")) {
                    statement.execute("ALTER TABLE orders RENAME COLUMN order_line TO line_no");
                    columns.remove("order_line");
                    columns.add("line_no");
                }
                addColumnIfMissing(statement, columns, "line_no",
                        "ALTER TABLE orders ADD COLUMN line_no TEXT NOT NULL DEFAULT ''");
                addColumnIfMissing(statement, columns, "work_code",
                        "ALTER TABLE orders ADD COLUMN work_code TEXT NOT NULL DEFAULT ''");
                addColumnIfMissing(statement, columns, "promised_date",
                        "ALTER TABLE orders ADD COLUMN promised_date TEXT NOT NULL DEFAULT ''");
                addColumnIfMissing(statement, columns, "customer",
                        "ALTER TABLE orders ADD COLUMN customer TEXT NOT NULL DEFAULT ''");
                addColumnIfMissing(statement, columns, "order_type",
                        "ALTER TABLE orders ADD COLUMN order_type TEXT NOT NULL DEFAULT ''");
                // 历史订单没有类型时随机分配 LY / GS / KS / LS
                statement.execute("""
                        UPDATE orders
                        SET order_type = CASE ABS(RANDOM()) % 4
                            WHEN 0 THEN 'LY'
                            WHEN 1 THEN 'GS'
                            WHEN 2 THEN 'KS'
                            ELSE 'LS'
                        END
                        WHERE order_type IS NULL OR order_type = ''
                        """);
            }
            try (Statement statement = connection.createStatement()) {
                // 订单编码可重复，但相同订单编码下的行号不能重复
                statement.execute(
                        "CREATE UNIQUE INDEX IF NOT EXISTS uk_orders_code_line"
                                + " ON orders (order_code, line_no)");
            } catch (SQLException error) {
                log.warn("Skip creating unique index uk_orders_code_line: {}", error.getMessage());
            }
        }
    }

    private void addColumnIfMissing(Statement statement, Set<String> columns, String column,
                                    String sql) throws SQLException {
        if (columns.contains(column)) {
            return;
        }
        statement.execute(sql);
        columns.add(column);
    }

    private Set<String> readColumns(Connection connection, String table) throws SQLException {
        Set<String> columns = new HashSet<>();
        try (PreparedStatement statement = connection.prepareStatement("PRAGMA table_info(" + table + ")");
             ResultSet resultSet = statement.executeQuery()) {
            while (resultSet.next()) {
                columns.add(resultSet.getString("name"));
            }
        }
        return columns;
    }
}
