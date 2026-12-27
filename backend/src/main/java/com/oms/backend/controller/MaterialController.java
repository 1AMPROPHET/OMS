package com.oms.backend.controller;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.oms.backend.common.ApiResponse;
import com.oms.backend.common.IdGenerator;
import com.oms.backend.entity.Material;
import com.oms.backend.service.MaterialService;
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
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/materials")
@RequiredArgsConstructor
public class MaterialController {

    private static final Map<String, String> SORTABLE_COLUMNS = Map.ofEntries(
            Map.entry("id", "id"),
            Map.entry("code", "code"),
            Map.entry("desc", "description"),
            Map.entry("type", "model_type"),
            Map.entry("requiredDate", "required_date"),
            Map.entry("lt", "lt"),
            Map.entry("unit", "unit"),
            Map.entry("inventory", "inventory"),
            Map.entry("po", "po"),
            Map.entry("pr", "pr"),
            Map.entry("createdAt", "created_at"));

    private static final String CODE_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    private static final int CODE_LENGTH = 8;
    private static final SecureRandom RANDOM = new SecureRandom();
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

    private final MaterialService materialService;

    @GetMapping
    public ApiResponse<Page<Material>> page(@RequestParam(defaultValue = "1") long current,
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
        QueryWrapper<Material> query = Wrappers.<Material>query()
                .and(StringUtils.hasText(keyword), wrapper -> wrapper
                        .apply("code ILIKE {0}", "%" + keyword + "%")
                        .or().apply("model_type ILIKE {0}", "%" + keyword + "%")
                        .or().apply("description ILIKE {0}", "%" + keyword + "%"));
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
        // 按值筛选：filterIn.<列名>=["A","B"]，值为空字符串表示空白单元格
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
            List<Material> materials = materialService.list(query);
            Page<Material> result = new Page<>(1, materials.size(), materials.size());
            result.setRecords(materials);
            return ApiResponse.success(result);
        }
        return ApiResponse.success(materialService.page(new Page<>(current, size), query));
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
        QueryWrapper<Material> query = Wrappers.<Material>query()
                .select(dbColumn + " AS value", "COUNT(*) AS total")
                .and(StringUtils.hasText(keyword), wrapper -> wrapper
                        .apply("code ILIKE {0}", "%" + keyword + "%")
                        .or().apply("model_type ILIKE {0}", "%" + keyword + "%")
                        .or().apply("description ILIKE {0}", "%" + keyword + "%"))
                .groupBy(dbColumn)
                .orderByDesc("total");
        return ApiResponse.success(materialService.listMaps(query));
    }

    @GetMapping("/{id}")
    public ApiResponse<Material> detail(@PathVariable String id) {
        return ApiResponse.success(requireMaterial(id));
    }

    @PostMapping
    public ApiResponse<Material> create(@RequestBody Material request) {
        Material material = normalize(request);
        material.setId(IdGenerator.nextId());
        material.setCode(generateCode());
        materialService.save(material);
        return ApiResponse.success(material);
    }

    @PutMapping("/{id}")
    public ApiResponse<Material> update(@PathVariable String id, @RequestBody Material request) {
        Material existing = requireMaterial(id);
        Material material = normalize(request);
        material.setId(id);
        // 编码由系统生成，编辑时不改变
        material.setCode(existing.getCode());
        materialService.updateById(material);
        return ApiResponse.success(materialService.getById(id));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Boolean> delete(@PathVariable String id) {
        requireMaterial(id);
        materialService.removeById(id);
        return ApiResponse.success(true);
    }

    private Material requireMaterial(String id) {
        Material material = materialService.getById(id);
        if (material == null) {
            throw new IllegalArgumentException("物料不存在: " + id);
        }
        return material;
    }

    // 统一清洗并校验字段，空数字按 0 处理，负数不允许
    private Material normalize(Material request) {
        if (request == null) {
            throw new IllegalArgumentException("请求参数不能为空");
        }
        String requiredDate = trim(request.getRequiredDate());
        if (!requiredDate.isEmpty()) {
            if (!DATE_PATTERN.matcher(requiredDate).matches()) {
                throw new IllegalArgumentException("需求日期格式必须为 yyyy-MM-dd");
            }
            try {
                LocalDate.parse(requiredDate);
            } catch (DateTimeParseException error) {
                throw new IllegalArgumentException("需求日期不是有效日期");
            }
        }
        Material material = new Material();
        material.setDesc(trim(request.getDesc()));
        material.setType(trim(request.getType()));
        material.setRequiredDate(requiredDate);
        material.setUnit(trim(request.getUnit()));
        material.setLeadTime(normalizeNumber(request.getLeadTime(), "货期"));
        material.setInventory(normalizeNumber(request.getInventory(), "库存"));
        material.setPo(normalizeNumber(request.getPo(), "申请PO"));
        material.setPr(normalizeNumber(request.getPr(), "订单PR"));
        return material;
    }

    private Integer normalizeNumber(Integer value, String label) {
        int number = value == null ? 0 : value;
        if (number < 0) {
            throw new IllegalArgumentException(label + "不能为负数");
        }
        return number;
    }

    private String trim(String value) {
        return value == null ? "" : value.trim();
    }

    // 生成唯一的 8 位数字与大写字母随机编码（至少包含一个数字和一个字母）
    private String generateCode() {
        for (int attempt = 0; attempt < 50; attempt++) {
            String code = randomCode();
            Long count = materialService.count(
                    Wrappers.<Material>lambdaQuery().eq(Material::getCode, code));
            if (count == null || count == 0) {
                return code;
            }
        }
        throw new IllegalStateException("物料编码生成失败，请重试");
    }

    private String randomCode() {
        while (true) {
            StringBuilder builder = new StringBuilder(CODE_LENGTH);
            boolean hasDigit = false;
            boolean hasLetter = false;
            for (int index = 0; index < CODE_LENGTH; index++) {
                char ch = CODE_CHARS.charAt(RANDOM.nextInt(CODE_CHARS.length()));
                if (Character.isDigit(ch)) {
                    hasDigit = true;
                } else {
                    hasLetter = true;
                }
                builder.append(ch);
            }
            if (hasDigit && hasLetter) {
                return builder.toString();
            }
        }
    }

    // 列筛选：文本按空格拆分为多个关键字（取「或」），数字按比较运算
    private void applyColumnFilter(QueryWrapper<Material> query, String column, String type,
                                   String operator, String value) {
        query.and(wrapper -> appendCondition(wrapper, column, type, operator, value));
    }

    // 单个条件的查询片段，直接追加到 wrapper；多关键字之间为「或」并用括号包住
    private void appendCondition(QueryWrapper<Material> wrapper, String column, String type,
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

    private void appendTextCondition(QueryWrapper<Material> wrapper, String column, String operator,
                                     String token) {
        switch (operator) {
            case "equals" -> wrapper.eq(column, token);
            case "startsWith" -> wrapper.apply(column + " ILIKE {0}", token + "%");
            case "endsWith" -> wrapper.apply(column + " ILIKE {0}", "%" + token);
            default -> wrapper.apply(column + " ILIKE {0}", "%" + token + "%");
        }
    }
}
