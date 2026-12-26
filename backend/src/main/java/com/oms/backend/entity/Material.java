package com.oms.backend.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

@Data
@TableName("materials")
public class Material {

    @TableId(type = IdType.INPUT)
    private String id;

    /** 8 位数字与大写字母随机组成的编码 */
    private String code;

    /** 描述 */
    @TableField("description")
    private String desc;

    /** 型号 */
    @TableField("model_type")
    private String type;

    /** 需求日期 yyyy-MM-dd */
    @TableField("required_date")
    private String requiredDate;

    /** 货期（天）；属性名避开 OGNL 运算符 lt，JSON 字段名仍为 lt */
    @TableField("lt")
    @JsonProperty("lt")
    private Integer leadTime;

    /** 单位 */
    private String unit;

    /** 库存 */
    private Integer inventory;

    /** 申请PO */
    private Integer po;

    /** 订单PR */
    private Integer pr;

    @TableField(fill = FieldFill.INSERT)
    private String createdAt;

    @TableField(fill = FieldFill.INSERT_UPDATE)
    private String updatedAt;
}
