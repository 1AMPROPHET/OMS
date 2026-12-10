package com.oms.backend.controller;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.oms.backend.common.ApiResponse;
import com.oms.backend.dto.UserInfo;
import com.oms.backend.dto.UserRoleRequest;
import com.oms.backend.entity.User;
import com.oms.backend.mapper.UserMapper;
import com.oms.backend.service.RoleService;
import lombok.RequiredArgsConstructor;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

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

    private final UserMapper userMapper;
    private final RoleService roleService;

    @GetMapping
    public ApiResponse<Page<UserInfo>> page(@RequestParam(defaultValue = "1") long current,
                                            @RequestParam(defaultValue = "10") long size,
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
                        .like("username", keyword)
                        .or().like("email", keyword)
                        .or().like("department", keyword)
                        .or().like("job_title", keyword));
        // 表头列筛选：filter.<列名>=关键字、filterOp.<列名>=匹配方式，列名需在白名单内，避免 SQL 注入
        params.forEach((key, value) -> {
            if (!key.startsWith(FILTER_PREFIX) || !StringUtils.hasText(value)) {
                return;
            }
            String field = key.substring(FILTER_PREFIX.length());
            String filterColumn = SORTABLE_COLUMNS.get(field);
            if (filterColumn == null) {
                return;
            }
            applyColumnFilter(query, filterColumn,
                    params.getOrDefault(FILTER_OP_PREFIX + field, "contains"), value.trim());
        });
        query.orderBy(true, StringUtils.hasText(sortBy) && ascending, column);
        Page<User> page = userMapper.selectPage(new Page<>(current, size), query);
        Page<UserInfo> result = new Page<>(page.getCurrent(), page.getSize(), page.getTotal());
        result.setRecords(page.getRecords().stream()
                .map(this::toInfo)
                .toList());
        return ApiResponse.success(result);
    }

    // 列筛选匹配方式：contains 包含、equals 等于、startsWith 开头、endsWith 结尾
    private void applyColumnFilter(QueryWrapper<User> query, String column,
                                   String operator, String value) {
        switch (operator) {
            case "equals" -> query.eq(column, value);
            case "startsWith" -> query.likeRight(column, value);
            case "endsWith" -> query.likeLeft(column, value);
            default -> query.like(column, value);
        }
    }

    @PutMapping("/{id}/role")
    public ApiResponse<UserInfo> updateRole(@PathVariable Long id,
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

    private UserInfo toInfo(User user) {
        return new UserInfo(user.getId(), user.getUsername(), user.getRole(),
                user.getEmail(), user.getDepartment(), user.getJobTitle(), user.getStatus(),
                user.getLocation(), user.getJoinedAt(), user.getLastLoginAt(), user.getCreatedAt());
    }
}
