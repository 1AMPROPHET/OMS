package com.oms.backend.controller;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.oms.backend.common.ApiResponse;
import com.oms.backend.dto.UserInfo;
import com.oms.backend.dto.UserRoleRequest;
import com.oms.backend.dto.UserUpdateRequest;
import com.oms.backend.entity.User;
import com.oms.backend.mapper.UserMapper;
import com.oms.backend.service.RoleService;
import lombok.RequiredArgsConstructor;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private static final Map<String, String> SORTABLE_COLUMNS = Map.ofEntries(
            Map.entry("id", "id"),
            Map.entry("username", "username"),
            Map.entry("role", "role"),
            Map.entry("email", "email"),
            Map.entry("department", "department"),
            Map.entry("jobTitle", "job_title"),
            Map.entry("status", "status"),
            Map.entry("location", "location"),
            Map.entry("joinedAt", "joined_at"),
            Map.entry("lastLoginAt", "last_login_at"),
            Map.entry("createdAt", "created_at"));

    private static final String FILTER_PREFIX = "filter.";
    private static final String FILTER_OP_PREFIX = "filterOp.";
    private static final String FILTER_TYPE_PREFIX = "filterType.";
    private static final String FILTER2_PREFIX = "filter2.";
    private static final String FILTER_OP2_PREFIX = "filterOp2.";
    private static final String FILTER_TYPE2_PREFIX = "filterType2.";
    private static final String FILTER_LOGIC_PREFIX = "filterLogic.";
    private static final String FILTER_IN_PREFIX = "filterIn.";
    private static final ObjectMapper JSON = new ObjectMapper();

    private final UserMapper userMapper;
    private final RoleService roleService;

    @GetMapping
    public ApiResponse<Page<UserInfo>> page(@RequestParam(defaultValue = "1") long current,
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
        QueryWrapper<User> query = Wrappers.<User>query()
                .and(StringUtils.hasText(keyword), wrapper -> wrapper
                        .apply("username ILIKE {0}", "%" + keyword + "%")
                        .or().apply("email ILIKE {0}", "%" + keyword + "%")
                        .or().apply("department ILIKE {0}", "%" + keyword + "%")
                        .or().apply("job_title ILIKE {0}", "%" + keyword + "%"));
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
        // 按值筛选：filterIn.<列名>=["仓储部","财务部"]，值为空字符串表示空白单元格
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
            List<User> users = userMapper.selectList(query);
            Page<UserInfo> result = new Page<>(1, users.size(), users.size());
            result.setRecords(users.stream()
                    .map(this::toInfo)
                    .toList());
            return ApiResponse.success(result);
        }
        Page<User> page = userMapper.selectPage(new Page<>(current, size), query);
        Page<UserInfo> result = new Page<>(page.getCurrent(), page.getSize(), page.getTotal());
        result.setRecords(page.getRecords().stream()
                .map(this::toInfo)
                .toList());
        return ApiResponse.success(result);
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
        QueryWrapper<User> query = Wrappers.<User>query()
                .select(dbColumn + " AS value", "COUNT(*) AS total")
                .and(StringUtils.hasText(keyword), wrapper -> wrapper
                        .apply("username ILIKE {0}", "%" + keyword + "%")
                        .or().apply("email ILIKE {0}", "%" + keyword + "%")
                        .or().apply("department ILIKE {0}", "%" + keyword + "%")
                        .or().apply("job_title ILIKE {0}", "%" + keyword + "%"))
                .groupBy(dbColumn)
                .orderByDesc("total");
        return ApiResponse.success(userMapper.selectMaps(query));
    }

    // 列筛选：文本按空格拆分为多个关键字（取「或」），数字按比较运算
    private void applyColumnFilter(QueryWrapper<User> query, String column, String type,
                                   String operator, String value) {
        query.and(wrapper -> appendCondition(wrapper, column, type, operator, value));
    }

    // 单个条件的查询片段，直接追加到 wrapper；多关键字之间为「或」并用括号包住
    private void appendCondition(QueryWrapper<User> wrapper, String column, String type,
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

    private void appendTextCondition(QueryWrapper<User> wrapper, String column, String operator,
                                     String token) {
        switch (operator) {
            case "equals" -> wrapper.eq(column, token);
            case "startsWith" -> wrapper.apply(column + " ILIKE {0}", token + "%");
            case "endsWith" -> wrapper.apply(column + " ILIKE {0}", "%" + token);
            default -> wrapper.apply(column + " ILIKE {0}", "%" + token + "%");
        }
    }

    @PutMapping("/{id}/role")
    public ApiResponse<UserInfo> updateRole(@PathVariable String id,
                                            @RequestBody UserRoleRequest request) {
        User user = userMapper.selectById(id);
        if (user == null) {
            throw new IllegalArgumentException("账号不存在: " + id);
        }
        String role = request.getRole() == null ? "" : request.getRole().trim().toUpperCase();
        if (role.isEmpty() || !roleService.exists(role)) {
            throw new IllegalArgumentException("角色不存在: " + request.getRole());
        }
        user.setRole(role);
        userMapper.updateById(user);
        return ApiResponse.success(toInfo(user));
    }

    @PutMapping("/{id}")
    public ApiResponse<UserInfo> update(@PathVariable String id,
                                        @RequestBody UserUpdateRequest request) {
        User user = userMapper.selectById(id);
        if (user == null) {
            throw new IllegalArgumentException("账号不存在: " + id);
        }
        String username = request.getUsername() == null ? "" : request.getUsername().trim();
        if (username.isEmpty()) {
            throw new IllegalArgumentException("账号名称不能为空");
        }
        Long duplicate = userMapper.selectCount(Wrappers.<User>lambdaQuery()
                .eq(User::getUsername, username)
                .ne(User::getId, id));
        if (duplicate != null && duplicate > 0) {
            throw new IllegalArgumentException("账号已存在");
        }
        String role = request.getRole() == null ? "" : request.getRole().trim().toUpperCase();
        if (role.isEmpty() || !roleService.exists(role)) {
            throw new IllegalArgumentException("角色不存在: " + request.getRole());
        }
        user.setUsername(username);
        user.setRole(role);
        if (request.getAvatar() != null) {
            user.setAvatar(request.getAvatar().trim());
        }
        userMapper.updateById(user);
        return ApiResponse.success(toInfo(user));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Boolean> delete(@PathVariable String id) {
        User user = userMapper.selectById(id);
        if (user == null) {
            throw new IllegalArgumentException("账号不存在: " + id);
        }
        if ("Admin".equalsIgnoreCase(user.getUsername())) {
            throw new IllegalArgumentException("不能删除内置管理员账号");
        }
        userMapper.deleteById(id);
        return ApiResponse.success(true);
    }

    private UserInfo toInfo(User user) {
        return new UserInfo(user.getId(), user.getUsername(), user.getRole(), user.getAvatar(),
                user.getEmail(), user.getDepartment(), user.getJobTitle(), user.getStatus(),
                user.getLocation(), user.getJoinedAt(), user.getLastLoginAt(), user.getCreatedAt());
    }
}
