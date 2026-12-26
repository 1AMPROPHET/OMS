package com.oms.backend.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.oms.backend.common.IdGenerator;
import com.oms.backend.dto.RoleCreateRequest;
import com.oms.backend.dto.RoleView;
import com.oms.backend.entity.Role;
import com.oms.backend.entity.User;
import com.oms.backend.mapper.RoleMapper;
import com.oms.backend.mapper.UserMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RoleService {

    public static final String ROLE_ADMIN = "ADMIN";
    public static final String ROLE_USER = "USER";
    public static final String ROLE_GUEST = "GUEST";

    /** 菜单标识，顺序与前端侧边栏一致 */
    public static final List<String> MENU_KEYS = List.of(
            "overview", "order", "material", "upload", "modeling", "account", "role", "setting");

    private static final Map<String, List<String>> DEFAULT_MENUS;

    static {
        Map<String, List<String>> defaults = new LinkedHashMap<>();
        defaults.put(ROLE_ADMIN, MENU_KEYS);
        defaults.put(ROLE_USER, List.of(
                "overview", "order", "material", "upload", "modeling", "account", "setting"));
        defaults.put(ROLE_GUEST, List.of("overview", "setting"));
        DEFAULT_MENUS = defaults;
    }

    private final RoleMapper roleMapper;
    private final UserMapper userMapper;

    /** 为缺失的内置角色写入默认菜单权限；已存在的内置角色补齐新增的建模菜单 */
    public void initDefaults() {
        String fullMenus = String.join(",", MENU_KEYS);
        List<String> legacyUserMenus = List.of(
                "overview", "order", "material", "upload", "account", "setting");
        DEFAULT_MENUS.forEach((code, menus) -> {
            Role role = findByCode(code);
            if (role == null) {
                Role created = new Role();
                created.setId(IdGenerator.nextId());
                created.setCode(code);
                created.setName("");
                created.setDescription("");
                created.setMenus(String.join(",", menus));
                created.setBuiltIn(true);
                roleMapper.insert(created);
                return;
            }
            // 管理员始终拥有全部菜单，补齐新增的建模菜单
            if (ROLE_ADMIN.equals(code) && !fullMenus.equals(role.getMenus())) {
                role.setMenus(fullMenus);
                roleMapper.updateById(role);
                return;
            }
            // 普通用户仍停留在旧默认菜单时，同步补齐建模菜单
            if (ROLE_USER.equals(code)) {
                List<String> current = role.getMenus() == null || role.getMenus().isBlank()
                        ? List.of()
                        : Arrays.asList(role.getMenus().split(","));
                if (current.size() == legacyUserMenus.size() && current.containsAll(legacyUserMenus)) {
                    role.setMenus(String.join(",", menus));
                    roleMapper.updateById(role);
                }
            }
        });
    }

    public List<RoleView> list() {
        initDefaults();
        return roleMapper.selectList(Wrappers.<Role>query()
                        .orderByDesc("built_in")
                        .orderByAsc("created_at")
                        .orderByAsc("code"))
                .stream()
                .map(this::toView)
                .toList();
    }

    /** 判断角色编码是否存在 */
    public boolean exists(String code) {
        return findByCode(code == null ? "" : code.trim().toUpperCase()) != null;
    }

    public RoleView create(RoleCreateRequest request) {
        String name = request.getName() == null ? "" : request.getName().trim();
        if (name.isEmpty()) {
            throw new IllegalArgumentException("角色名称不能为空");
        }
        Long duplicated = roleMapper.selectCount(
                Wrappers.<Role>lambdaQuery().eq(Role::getName, name));
        if (duplicated != null && duplicated > 0) {
            throw new IllegalArgumentException("角色名称已存在");
        }

        Role role = new Role();
        role.setId(IdGenerator.nextId());
        role.setCode("ROLE_" + UUID.randomUUID().toString()
                .replace("-", "").substring(0, 8).toUpperCase());
        role.setName(name);
        role.setDescription(request.getDescription() == null ? "" : request.getDescription().trim());
        role.setMenus(String.join(",", filterMenus(request.getMenus())));
        role.setBuiltIn(false);
        roleMapper.insert(role);
        return toView(role);
    }

    public RoleView update(String id, List<String> menus) {
        Role role = roleMapper.selectById(id);
        if (role == null) {
            throw new IllegalArgumentException("角色不存在: " + id);
        }
        // 管理员始终拥有全部菜单权限
        List<String> effective = ROLE_ADMIN.equals(role.getCode()) ? MENU_KEYS : filterMenus(menus);
        role.setMenus(String.join(",", effective));
        roleMapper.updateById(role);
        return toView(role);
    }

    public void delete(String id) {
        Role role = roleMapper.selectById(id);
        if (role == null) {
            throw new IllegalArgumentException("角色不存在: " + id);
        }
        if (Boolean.TRUE.equals(role.getBuiltIn())) {
            throw new IllegalArgumentException("内置角色不可删除");
        }
        Long used = userMapper.selectCount(
                Wrappers.<User>lambdaQuery().eq(User::getRole, role.getCode()));
        if (used != null && used > 0) {
            throw new IllegalArgumentException("该角色下仍有账号，无法删除");
        }
        roleMapper.deleteById(role.getId());
    }

    private Role findByCode(String code) {
        return roleMapper.selectOne(Wrappers.<Role>lambdaQuery().eq(Role::getCode, code));
    }

    private List<String> filterMenus(List<String> menus) {
        if (menus == null) {
            return List.of();
        }
        return MENU_KEYS.stream().filter(menus::contains).toList();
    }

    private RoleView toView(Role role) {
        List<String> saved = role.getMenus() == null || role.getMenus().isBlank()
                ? List.of()
                : Arrays.asList(role.getMenus().split(","));
        return new RoleView(
                role.getId(),
                role.getCode(),
                role.getName() == null ? "" : role.getName(),
                role.getDescription() == null ? "" : role.getDescription(),
                MENU_KEYS.stream().filter(saved::contains).toList(),
                Boolean.TRUE.equals(role.getBuiltIn()));
    }
}
