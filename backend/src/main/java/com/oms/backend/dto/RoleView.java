package com.oms.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Data;

import java.util.List;

@Data
@AllArgsConstructor
public class RoleView {

    private String id;
    private String code;
    private String name;
    private String description;
    private List<String> menus;
    private boolean builtIn;
}
