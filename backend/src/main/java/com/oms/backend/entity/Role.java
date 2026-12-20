package com.oms.backend.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

@Data
@TableName("roles")
public class Role {

    @TableId(type = IdType.INPUT)
    private String id;

    /** 角色编码：内置角色为 ADMIN/USER/GUEST，账号 role 字段引用该编码 */
    private String code;

    private String name;

    private String description;

    private String menus;

    private Boolean builtIn;

    @TableField(fill = FieldFill.INSERT)
    private String createdAt;

    @TableField(fill = FieldFill.INSERT_UPDATE)
    private String updatedAt;
}
