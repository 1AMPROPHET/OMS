package com.oms.backend.init;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.oms.backend.common.IdGenerator;
import com.oms.backend.entity.User;
import com.oms.backend.mapper.UserMapper;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(4)
@RequiredArgsConstructor
public class AdminAccountInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminAccountInitializer.class);
    private static final String ADMIN_USERNAME = "Admin";
    private static final String ADMIN_PASSWORD = "123456";
    private static final String ADMIN_ROLE = "ADMIN";

    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(ApplicationArguments args) {
        Long count = userMapper.selectCount(
                Wrappers.<User>lambdaQuery().eq(User::getUsername, ADMIN_USERNAME));
        if (count != null && count > 0) {
            return;
        }

        User admin = new User();
        admin.setId(IdGenerator.nextId());
        admin.setUsername(ADMIN_USERNAME);
        admin.setPassword(passwordEncoder.encode(ADMIN_PASSWORD));
        admin.setRole(ADMIN_ROLE);
        userMapper.insert(admin);

        log.info("Initialized admin account: {}", ADMIN_USERNAME);
    }
}
