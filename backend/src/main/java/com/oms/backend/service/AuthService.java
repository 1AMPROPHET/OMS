package com.oms.backend.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.oms.backend.dto.UserInfo;
import com.oms.backend.entity.User;
import com.oms.backend.mapper.UserMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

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
        return new UserInfo(user.getId(), user.getUsername(), user.getRole(), user.getEmail(),
                user.getDepartment(), user.getJobTitle(), user.getStatus(), user.getLocation(),
                user.getJoinedAt(), user.getLastLoginAt(), user.getCreatedAt());
    }
}
