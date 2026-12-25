package com.oms.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Data;

import java.util.List;

@Data
@AllArgsConstructor
public class ModelView {

    private String id;
    private String code;
    private String name;
    private String description;
    private int attributeCount;
    private List<ModelAttributeView> attributes;
    private String createdAt;
    private String updatedAt;
}
