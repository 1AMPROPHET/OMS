package com.oms.backend.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.oms.backend.common.IdGenerator;
import com.oms.backend.dto.UserInfo;
import com.oms.backend.entity.User;
import com.oms.backend.mapper.UserMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.LocalDate;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;

    public UserInfo login(String username, String rawPassword) {
        User user = userMapper.selectOne(Wrappers.<User>lambdaQuery()
                .eq(User::getUsername, username.trim()));
        if (user == null || !passwordEncoder.matches(rawPassword, user.getPassword())) {
            throw new IllegalArgumentException("账号或密码错误");
        }
        return toInfo(user);
    }

    /** 注册新账号，默认分配普通用户角色 */
    public UserInfo register(String username, String rawPassword, String confirmPassword) {
        String name = username == null ? "" : username.trim();
        if (name.isEmpty()) {
            throw new IllegalArgumentException("账号不能为空");
        }
        if (rawPassword == null || rawPassword.length() < 6) {
            throw new IllegalArgumentException("密码不得少于 6 位");
        }
        if (!rawPassword.equals(confirmPassword)) {
            throw new IllegalArgumentException("两次输入的密码不一致");
        }
        Long existing = userMapper.selectCount(
                Wrappers.<User>lambdaQuery().eq(User::getUsername, name));
        if (existing != null && existing > 0) {
            throw new IllegalArgumentException("账号已存在");
        }

        User user = new User();
        user.setId(IdGenerator.nextId());
        user.setUsername(name);
        user.setPassword(passwordEncoder.encode(rawPassword));
        user.setRole(RoleService.ROLE_USER);
        user.setStatus("Active");
        user.setJoinedAt(LocalDate.now().toString());
        userMapper.insert(user);
        return toInfo(user);
    }

    private UserInfo toInfo(User user) {
        return new UserInfo(user.getId(), user.getUsername(), user.getRole(), user.getAvatar(),
                user.getEmail(), user.getDepartment(), user.getJobTitle(), user.getStatus(),
                user.getLocation(), user.getJoinedAt(), user.getLastLoginAt(), user.getCreatedAt());
    }
}
