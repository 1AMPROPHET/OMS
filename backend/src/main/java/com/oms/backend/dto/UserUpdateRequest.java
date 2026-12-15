package com.oms.backend.dto;

import lombok.Data;

@Data
public class UserUpdateRequest {

    private String username;
    private String role;
    private String avatar;
}
