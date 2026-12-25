package com.oms.backend.dto;

import lombok.Data;

import java.util.List;

@Data
public class ModelCreateRequest {

    private String code;
    private String name;
    private String description;
    private List<ModelAttributeRequest> attributes;
}
