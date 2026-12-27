package com.oms.backend.controller;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.oms.backend.common.ApiResponse;
import com.oms.backend.common.IdGenerator;
import com.oms.backend.entity.Order;
import com.oms.backend.service.OrderService;
import lombok.RequiredArgsConstructor;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/orders")
@RequiredArgsConstructor
public class OrderController {

    private static final Map<String, String> SORTABLE_COLUMNS = Map.ofEntries(
            Map.entry("id", "id"),
            Map.entry("orderCode", "order_code"),
            Map.entry("lineNo", "line_no"),
            Map.entry("workCode", "work_code"),
            Map.entry("promisedDate", "promised_date"),
            Map.entry("customer", "customer"),
            Map.entry("type", "order_type"),
            Map.entry("createdAt", "created_at"));

    private static final String[] ORDER_TYPE_CODES = {"LY", "GS", "KS", "LS"};
    private static final Set<String> ORDER_TYPES = Set.of(ORDER_TYPE_CODES);

    private static final Pattern ORDER_CODE_PATTERN = Pattern.compile("^[A-Za-z0-9]{8}$");
    private static final Pattern LINE_NO_PATTERN = Pattern.compile("^\\d+(\\.\\d+)+$");
    private static final Pattern DATE_PATTERN = Pattern.compile("^\\d{4}-\\d{2}-\\d{2}$");

    private static final String FILTER_PREFIX = "filter.";
    private static final String FILTER_OP_PREFIX = "filterOp.";
    private static final String FILTER_TYPE_PREFIX = "filterType.";
    private static final String FILTER2_PREFIX = "filter2.";
    private static final String FILTER_OP2_PREFIX = "filterOp2.";
    private static final String FILTER_TYPE2_PREFIX = "filterType2.";
    private static final String FILTER_LOGIC_PREFIX = "filterLogic.";
    private static final String FILTER_IN_PREFIX = "filterIn.";
    private static final ObjectMapper JSON = new ObjectMapper();

    private final OrderService orderService;

    @GetMapping
    public ApiResponse<Page<Order>> page(@RequestParam(defaultValue = "1") long current,
                                         @RequestParam(defaultValue = "10") long size,
                                         @RequestParam(defaultValue = "true") boolean pagination,
                                         @RequestParam(required = false) String keyword,
                                         @RequestParam(required = false) String sortBy,
                                         @RequestParam(required = false) String sortDirection,
                                         @RequestParam Map<String, String> params) {
        boolean ascending = "ascending".equalsIgnoreCase(sortDirection)
                || "asc".equalsIgnoreCase(sortDirection);
        String column = StringUtils.hasText(sortBy)
                ? SORTABLE_COLUMNS.getOrDefault(sortBy, "id")
                : "id";
        QueryWrapper<Order> query = Wrappers.<Order>query()
                .and(StringUtils.hasText(keyword), wrapper -> wrapper
                        .apply("order_code ILIKE {0}", "%" + keyword + "%")
                        .or().apply("line_no ILIKE {0}", "%" + keyword + "%")
                        .or().apply("work_code ILIKE {0}", "%" + keyword + "%")
                        .or().apply("promised_date ILIKE {0}", "%" + keyword + "%")
                        .or().apply("customer ILIKE {0}", "%" + keyword + "%"));
        // 表头列筛选：filter.<列名>=关键字、filterOp.<列名>=匹配方式，第二条件用 filter2./filterOp2.，
        // filterLogic.<列名>=or 表示两个条件取「或」；列名需在白名单内，避免 SQL 注入
        params.forEach((key, value) -> {
            if (!key.startsWith(FILTER_PREFIX) || !StringUtils.hasText(value)) {
                return;
            }
            String field = key.substring(FILTER_PREFIX.length());
            String filterColumn = SORTABLE_COLUMNS.get(field);
            if (filterColumn == null) {
                return;
            }
            String type = params.getOrDefault(FILTER_TYPE_PREFIX + field, "text");
            String operator = params.getOrDefault(FILTER_OP_PREFIX + field, "contains");
            String secondValue = params.get(FILTER2_PREFIX + field);
            if (!StringUtils.hasText(secondValue)) {
                applyColumnFilter(query, filterColumn, type, operator, value.trim());
                return;
            }
            String secondType = params.getOrDefault(FILTER_TYPE2_PREFIX + field, "text");
            String secondOperator = params.getOrDefault(FILTER_OP2_PREFIX + field, "contains");
            boolean anyMatch = "or".equalsIgnoreCase(
                    params.getOrDefault(FILTER_LOGIC_PREFIX + field, "and"));
            query.and(wrapper -> {
                appendCondition(wrapper, filterColumn, type, operator, value.trim());
                if (anyMatch) {
                    wrapper.or();
                }
                appendCondition(wrapper, filterColumn, secondType, secondOperator,
                        secondValue.trim());
            });
        });
        // 按值筛选：filterIn.<列名>=["SO202601","SO202602"]，值为空字符串表示空白单元格
        params.forEach((key, value) -> {
            if (!key.startsWith(FILTER_IN_PREFIX) || !StringUtils.hasText(value)) {
                return;
            }
            String field = key.substring(FILTER_IN_PREFIX.length());
            String filterColumn = SORTABLE_COLUMNS.get(field);
            if (filterColumn == null) {
                return;
            }
            List<String> values;
            try {
                values = JSON.readValue(value, new TypeReference<List<String>>() {
                });
            } catch (Exception error) {
                return;
            }
            if (values.isEmpty()) {
                return;
            }
            List<String> texts = values.stream().filter(StringUtils::hasText).toList();
            boolean blank = texts.size() != values.size();
            query.and(wrapper -> {
                if (blank) {
                    wrapper.isNull(filterColumn).or().eq(filterColumn, "");
                    if (!texts.isEmpty()) {
                        wrapper.or();
                    }
                }
                if (!texts.isEmpty()) {
                    wrapper.in(filterColumn, texts);
                }
            });
        });
        query.orderBy(true, StringUtils.hasText(sortBy) && ascending, column);
        // 不分页模式：一次性返回全部记录，前端配合虚拟滚动渲染
        if (!pagination) {
            List<Order> orders = orderService.list(query);
            Page<Order> result = new Page<>(1, orders.size(), orders.size());
            result.setRecords(orders);
            return ApiResponse.success(result);
        }
        return ApiResponse.success(orderService.page(new Page<>(current, size), query));
    }

    // 按值筛选的候选值：返回指定列去重后的值与出现次数
    @GetMapping("/column-values")
    public ApiResponse<List<Map<String, Object>>> columnValues(
            @RequestParam String column,
            @RequestParam(required = false) String keyword) {
        String dbColumn = SORTABLE_COLUMNS.get(column);
        if (dbColumn == null) {
            return ApiResponse.success(List.of());
        }
        QueryWrapper<Order> query = Wrappers.<Order>query()
                .select(dbColumn + " AS value", "COUNT(*) AS total")
                .and(StringUtils.hasText(keyword), wrapper -> wrapper
                        .apply("order_code ILIKE {0}", "%" + keyword + "%")
                        .or().apply("line_no ILIKE {0}", "%" + keyword + "%")
                        .or().apply("work_code ILIKE {0}", "%" + keyword + "%")
                        .or().apply("promised_date ILIKE {0}", "%" + keyword + "%")
                        .or().apply("customer ILIKE {0}", "%" + keyword + "%"))
                .groupBy(dbColumn)
                .orderByDesc("total");
        return ApiResponse.success(orderService.listMaps(query));
    }

    // 过去 12 个月（含当前月）按月统计订单数量，并按 LY / GS / KS / LS 四种类型拆分
    @GetMapping("/monthly-stats")
    public ApiResponse<List<Map<String, Object>>> monthlyStats() {
        YearMonth current = YearMonth.now();
        YearMonth start = current.minusMonths(11);
        String startDate = start.atDay(1) + " 00:00:00";
        QueryWrapper<Order> query = Wrappers.<Order>query()
                .select("substr(created_at, 1, 7) AS month", "order_type AS type", "COUNT(*) AS total")
                .ge("created_at", startDate)
                .groupBy("substr(created_at, 1, 7)", "order_type");
        Map<String, Map<String, Long>> counts = new HashMap<>();
        for (Map<String, Object> row : orderService.listMaps(query)) {
            Object month = row.get("month");
            Object type = row.get("type");
            Object total = row.get("total");
            if (month == null || !(total instanceof Number number)) {
                continue;
            }
            String typeKey = type == null ? "" : String.valueOf(type);
            counts.computeIfAbsent(String.valueOf(month), key -> new HashMap<>())
                    .merge(typeKey, number.longValue(), Long::sum);
        }
        List<Map<String, Object>> result = new ArrayList<>();
        for (int index = 0; index < 12; index++) {
            String month = start.plusMonths(index).toString();
            Map<String, Long> monthCounts = counts.getOrDefault(month, Map.of());
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("month", month);
            long total = 0;
            for (String code : ORDER_TYPE_CODES) {
                long value = monthCounts.getOrDefault(code, 0L);
                item.put(code, value);
                total += value;
            }
            item.put("count", total);
            result.add(item);
        }
        return ApiResponse.success(result);
    }

    // 指定月份按天统计订单数量，并按 LY / GS / KS / LS 四种类型拆分（无订单的日期补 0）
    @GetMapping("/daily-stats")
    public ApiResponse<List<Map<String, Object>>> dailyStats(@RequestParam String month) {
        YearMonth yearMonth;
        try {
            yearMonth = YearMonth.parse(month);
        } catch (Exception ex) {
            throw new IllegalArgumentException("月份格式不正确，应为 yyyy-MM");
        }
        String startDate = yearMonth.atDay(1) + " 00:00:00";
        String endDate = yearMonth.plusMonths(1).atDay(1) + " 00:00:00";
        QueryWrapper<Order> query = Wrappers.<Order>query()
                .select("substr(created_at, 1, 10) AS stat_date", "order_type AS type", "COUNT(*) AS total")
                .ge("created_at", startDate)
                .lt("created_at", endDate)
                .groupBy("substr(created_at, 1, 10)", "order_type");
        Map<String, Map<String, Long>> counts = new HashMap<>();
        for (Map<String, Object> row : orderService.listMaps(query)) {
            Object date = row.get("stat_date");
            Object type = row.get("type");
            Object total = row.get("total");
            if (date == null || !(total instanceof Number number)) {
                continue;
            }
            String typeKey = type == null ? "" : String.valueOf(type);
            counts.computeIfAbsent(String.valueOf(date), key -> new HashMap<>())
                    .merge(typeKey, number.longValue(), Long::sum);
        }
        List<Map<String, Object>> result = new ArrayList<>();
        int days = yearMonth.lengthOfMonth();
        for (int day = 1; day <= days; day++) {
            String date = yearMonth.atDay(day).toString();
            Map<String, Long> dayCounts = counts.getOrDefault(date, Map.of());
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("date", date);
            item.put("day", day);
            long total = 0;
            for (String code : ORDER_TYPE_CODES) {
                long value = dayCounts.getOrDefault(code, 0L);
                item.put(code, value);
                total += value;
            }
            item.put("count", total);
            result.add(item);
        }
        return ApiResponse.success(result);
    }

    // 自定义时间范围统计：跨度 ≤ 30 天按天统计，超过 30 天按月统计，均补 0
    @GetMapping("/range-stats")
    public ApiResponse<Map<String, Object>> rangeStats(@RequestParam String start,
                                                       @RequestParam String end) {
        LocalDate startDate;
        LocalDate endDate;
        try {
            startDate = LocalDate.parse(start);
            endDate = LocalDate.parse(end);
        } catch (Exception ex) {
            throw new IllegalArgumentException("日期格式不正确，应为 yyyy-MM-dd");
        }
        if (startDate.isAfter(endDate)) {
            throw new IllegalArgumentException("开始日期不能晚于结束日期");
        }
        long days = ChronoUnit.DAYS.between(startDate, endDate) + 1;
        boolean byDay = days <= 30;
        String startTime = startDate + " 00:00:00";
        String endTime = endDate.plusDays(1) + " 00:00:00";
        String bucketExpr = byDay ? "substr(created_at, 1, 10)" : "substr(created_at, 1, 7)";
        QueryWrapper<Order> query = Wrappers.<Order>query()
                .select(bucketExpr + " AS bucket", "order_type AS type", "COUNT(*) AS total")
                .ge("created_at", startTime)
                .lt("created_at", endTime)
                .groupBy(bucketExpr, "order_type");
        Map<String, Map<String, Long>> counts = new HashMap<>();
        for (Map<String, Object> row : orderService.listMaps(query)) {
            Object bucket = row.get("bucket");
            Object type = row.get("type");
            Object total = row.get("total");
            if (bucket == null || !(total instanceof Number number)) {
                continue;
            }
            String typeKey = type == null ? "" : String.valueOf(type);
            counts.computeIfAbsent(String.valueOf(bucket), key -> new HashMap<>())
                    .merge(typeKey, number.longValue(), Long::sum);
        }
        List<Map<String, Object>> items = new ArrayList<>();
        if (byDay) {
            for (LocalDate date = startDate; !date.isAfter(endDate); date = date.plusDays(1)) {
                String key = date.toString();
                Map<String, Long> bucketCounts = counts.getOrDefault(key, Map.of());
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("date", key);
                item.put("day", date.getDayOfMonth());
                putTypeCounts(item, bucketCounts);
                items.add(item);
            }
        } else {
            YearMonth lastMonth = YearMonth.from(endDate);
            for (YearMonth month = YearMonth.from(startDate);
                 !month.isAfter(lastMonth); month = month.plusMonths(1)) {
                String key = month.toString();
                Map<String, Long> bucketCounts = counts.getOrDefault(key, Map.of());
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("month", key);
                putTypeCounts(item, bucketCounts);
                items.add(item);
            }
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("granularity", byDay ? "day" : "month");
        result.put("start", startDate.toString());
        result.put("end", endDate.toString());
        result.put("items", items);
        return ApiResponse.success(result);
    }

    private void putTypeCounts(Map<String, Object> item, Map<String, Long> bucketCounts) {
        long total = 0;
        for (String code : ORDER_TYPE_CODES) {
            long value = bucketCounts.getOrDefault(code, 0L);
            item.put(code, value);
            total += value;
        }
        item.put("count", total);
    }

    @GetMapping("/{id}")
    public ApiResponse<Order> detail(@PathVariable String id) {
        return ApiResponse.success(requireOrder(id));
    }

    @PostMapping
    public ApiResponse<Order> create(@RequestBody Order request) {
        Order order = normalize(request);
        ensureUnique(order.getOrderCode(), order.getLineNo(), null);
        order.setId(IdGenerator.nextId());
        orderService.save(order);
        return ApiResponse.success(order);
    }

    @PutMapping("/{id}")
    public ApiResponse<Order> update(@PathVariable String id, @RequestBody Order request) {
        Order existing = requireOrder(id);
        // 未传类型时保留原类型，避免编辑其他字段时被随机覆盖
        if (request != null && (request.getType() == null || request.getType().trim().isEmpty())) {
            request.setType(existing.getType());
        }
        Order order = normalize(request);
        ensureUnique(order.getOrderCode(), order.getLineNo(), id);
        order.setId(id);
        orderService.updateById(order);
        return ApiResponse.success(orderService.getById(id));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Boolean> delete(@PathVariable String id) {
        requireOrder(id);
        orderService.removeById(id);
        return ApiResponse.success(true);
    }

    private Order requireOrder(String id) {
        Order order = orderService.getById(id);
        if (order == null) {
            throw new IllegalArgumentException("订单不存在: " + id);
        }
        return order;
    }

    // 统一清洗并校验字段：订单编码 8 位数字或字母、行号如 1.1、承诺日期 yyyy-MM-dd
    private Order normalize(Order request) {
        if (request == null) {
            throw new IllegalArgumentException("请求参数不能为空");
        }
        String orderCode = request.getOrderCode() == null ? "" : request.getOrderCode().trim();
        if (orderCode.isEmpty()) {
            throw new IllegalArgumentException("订单编码不能为空");
        }
        if (!ORDER_CODE_PATTERN.matcher(orderCode).matches()) {
            throw new IllegalArgumentException("订单编码必须为8位数字或字母");
        }
        String lineNo = request.getLineNo() == null ? "" : request.getLineNo().trim();
        if (lineNo.isEmpty()) {
            throw new IllegalArgumentException("行号不能为空");
        }
        if (!LINE_NO_PATTERN.matcher(lineNo).matches()) {
            throw new IllegalArgumentException("行号格式不正确，应为类似 1.1 的格式");
        }
        String promisedDate = request.getPromisedDate() == null
                ? "" : request.getPromisedDate().trim();
        if (promisedDate.isEmpty()) {
            throw new IllegalArgumentException("承诺日期不能为空");
        }
        if (!DATE_PATTERN.matcher(promisedDate).matches()) {
            throw new IllegalArgumentException("承诺日期格式必须为 yyyy-MM-dd");
        }
        try {
            LocalDate.parse(promisedDate);
        } catch (DateTimeParseException error) {
            throw new IllegalArgumentException("承诺日期不是有效日期");
        }
        String type = request.getType() == null ? "" : request.getType().trim().toUpperCase();
        if (type.isEmpty()) {
            type = ORDER_TYPE_CODES[ThreadLocalRandom.current().nextInt(ORDER_TYPE_CODES.length)];
        } else if (!ORDER_TYPES.contains(type)) {
            throw new IllegalArgumentException("订单类型必须为 LY、GS、KS、LS 之一");
        }
        Order order = new Order();
        order.setOrderCode(orderCode);
        order.setLineNo(lineNo);
        order.setWorkCode(request.getWorkCode() == null ? "" : request.getWorkCode().trim());
        order.setPromisedDate(promisedDate);
        order.setCustomer(request.getCustomer() == null ? "" : request.getCustomer().trim());
        order.setType(type);
        return order;
    }

    // 订单编码可重复，但相同订单编码下的行号不能重复
    private void ensureUnique(String orderCode, String lineNo, String excludeId) {
        Long count = orderService.count(Wrappers.<Order>lambdaQuery()
                .eq(Order::getOrderCode, orderCode)
                .eq(Order::getLineNo, lineNo)
                .ne(excludeId != null, Order::getId, excludeId));
        if (count != null && count > 0) {
            throw new IllegalArgumentException("订单编码 " + orderCode + " 下已存在行号 " + lineNo);
        }
    }

    // 列筛选：文本按空格拆分为多个关键字（取「或」），数字按比较运算
    private void applyColumnFilter(QueryWrapper<Order> query, String column, String type,
                                   String operator, String value) {
        query.and(wrapper -> appendCondition(wrapper, column, type, operator, value));
    }

    // 单个条件的查询片段，直接追加到 wrapper；多关键字之间为「或」并用括号包住
    private void appendCondition(QueryWrapper<Order> wrapper, String column, String type,
                                 String operator, String value) {
        List<String> tokens = Arrays.stream(value.split("\\s+"))
                .filter(StringUtils::hasText)
                .toList();
        if (tokens.isEmpty()) {
            return;
        }
        if ("number".equals(type)) {
            BigDecimal target;
            try {
                target = new BigDecimal(tokens.get(0));
            } catch (NumberFormatException error) {
                return;
            }
            switch (operator) {
                case "ne" -> wrapper.ne(column, target);
                case "gt" -> wrapper.gt(column, target);
                case "ge" -> wrapper.ge(column, target);
                case "lt" -> wrapper.lt(column, target);
                case "le" -> wrapper.le(column, target);
                default -> wrapper.eq(column, target);
            }
            return;
        }
        if (tokens.size() == 1) {
            appendTextCondition(wrapper, column, operator, tokens.get(0));
            return;
        }
        wrapper.nested(nested -> {
            for (int index = 0; index < tokens.size(); index++) {
                if (index > 0) {
                    nested.or();
                }
                appendTextCondition(nested, column, operator, tokens.get(index));
            }
        });
    }

    private void appendTextCondition(QueryWrapper<Order> wrapper, String column, String operator,
                                     String token) {
        switch (operator) {
            case "equals" -> wrapper.eq(column, token);
            case "startsWith" -> wrapper.apply(column + " ILIKE {0}", token + "%");
            case "endsWith" -> wrapper.apply(column + " ILIKE {0}", "%" + token);
            default -> wrapper.apply(column + " ILIKE {0}", "%" + token + "%");
        }
    }
}
