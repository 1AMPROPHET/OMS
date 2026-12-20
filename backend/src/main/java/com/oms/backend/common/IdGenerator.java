package com.oms.backend.common;

import java.security.SecureRandom;

/**
 * 业务主键生成器：16 位随机数字字符串。
 */
public final class IdGenerator {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int LENGTH = 16;

    private IdGenerator() {
    }

    public static String nextId() {
        StringBuilder builder = new StringBuilder(LENGTH);
        // 首位取 1-9，保证生成的字符串始终是 16 位数字
        builder.append(1 + RANDOM.nextInt(9));
        for (int index = 1; index < LENGTH; index++) {
            builder.append(RANDOM.nextInt(10));
        }
        return builder.toString();
    }
}
