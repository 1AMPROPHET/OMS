package com.oms.backend.dto;

import lombok.Data;

@Data
public class ModelAttributeRequest {

    /** 已有属性传 ID，用于更新；新增属性可为空 */
    private String id;
    private String name;
    private String field;
    private String dataType;
    private Boolean required;
    private String description;
}
