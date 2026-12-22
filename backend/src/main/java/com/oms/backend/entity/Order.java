package com.oms.backend.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

@Data
@TableName("orders")
public class Order {

    @TableId(type = IdType.INPUT)
    private String id;

    private String orderCode;

    private String lineNo;

    private String workCode;

    private String promisedDate;

    private String customer;

    /** 订单类型：LY / GS / KS / LS */
    @TableField("order_type")
    private String type;

    @TableField(fill = FieldFill.INSERT)
    private String createdAt;

    @TableField(fill = FieldFill.INSERT_UPDATE)
    private String updatedAt;
}
