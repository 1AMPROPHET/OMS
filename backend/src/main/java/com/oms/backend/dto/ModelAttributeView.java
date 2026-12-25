package com.oms.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class ModelAttributeView {

    private String id;
    private String name;
    private String field;
    private String dataType;
    private boolean required;
    private String description;
}
