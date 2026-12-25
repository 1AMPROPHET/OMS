package com.oms.backend.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

@Data
@TableName("data_model_attributes")
public class DataModelAttribute {

    @TableId(type = IdType.INPUT)
    private String id;

    private String modelId;

    /** 属性名称，如「订单编码」 */
    private String name;

    /** 字段名，如 orderCode */
    private String field;

    /** 数据类型：text / number / boolean / date / datetime */
    private String dataType;

    private Boolean required;

    private String description;

    private Integer sortOrder;

    @TableField(fill = FieldFill.INSERT)
    private String createdAt;

    @TableField(fill = FieldFill.INSERT_UPDATE)
    private String updatedAt;
}
