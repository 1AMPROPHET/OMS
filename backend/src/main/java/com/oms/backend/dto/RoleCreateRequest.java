package com.oms.backend.dto;

import lombok.Data;

import java.util.List;

@Data
public class RoleCreateRequest {

    private String name;

    private String description;

    private List<String> menus;
}
