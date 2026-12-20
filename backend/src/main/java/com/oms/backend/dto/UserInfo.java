package com.oms.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class UserInfo {

    private String id;
    private String username;
    private String role;
    private String avatar;
    private String email;
    private String department;
    private String jobTitle;
    private String status;
    private String location;
    private String joinedAt;
    private String lastLoginAt;
    private String createdAt;
}
