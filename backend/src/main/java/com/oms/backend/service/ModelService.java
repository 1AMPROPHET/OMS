package com.oms.backend.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.oms.backend.common.IdGenerator;
import com.oms.backend.dto.ModelAttributeRequest;
import com.oms.backend.dto.ModelAttributeView;
import com.oms.backend.dto.ModelCreateRequest;
import com.oms.backend.dto.ModelUpdateRequest;
import com.oms.backend.dto.ModelView;
import com.oms.backend.entity.DataModel;
import com.oms.backend.entity.DataModelAttribute;
import com.oms.backend.mapper.DataModelAttributeMapper;
import com.oms.backend.mapper.DataModelMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class ModelService {

    private static final Set<String> DATA_TYPES = Set.of(
            "text", "number", "boolean", "date", "datetime");
    private static final Pattern FIELD_PATTERN = Pattern.compile("^[A-Za-z][A-Za-z0-9_]*$");

    private final DataModelMapper modelMapper;
    private final DataModelAttributeMapper attributeMapper;

    /** 为缺失的默认建模写入角色、账号、订单及属性定义，已存在的建模不覆盖 */
    @Transactional
    public void initDefaults() {
        seedModel("role", "角色", "角色及菜单权限信息", 1, List.of(
                new SeedAttribute("ID", "id", "text", true, "主键，系统生成的唯一标识"),
                new SeedAttribute("角色编码", "code", "text", true, "内置角色为 ADMIN / USER / GUEST"),
                new SeedAttribute("角色名称", "name", "text", true, "角色显示名称"),
                new SeedAttribute("角色描述", "description", "text", false, "角色的说明信息"),
                new SeedAttribute("菜单权限", "menus", "text", false, "可访问菜单列表，逗号分隔"),
                new SeedAttribute("内置角色", "builtIn", "boolean", false, "是否为系统内置角色"),
                new SeedAttribute("创建时间", "createdAt", "datetime", false, ""),
                new SeedAttribute("更新时间", "updatedAt", "datetime", false, "")));

        seedModel("user", "账号", "系统账号信息，包含登录账号、角色与部门", 2, List.of(
                new SeedAttribute("ID", "id", "text", true, "主键，系统生成的唯一标识"),
                new SeedAttribute("账号", "username", "text", true, "登录账号，全局唯一"),
                new SeedAttribute("密码", "password", "text", true, "加密后的登录密码"),
                new SeedAttribute("角色", "role", "text", true, "引用角色编码"),
                new SeedAttribute("头像", "avatar", "text", false, "头像图片地址"),
                new SeedAttribute("邮箱", "email", "text", false, "账号邮箱"),
                new SeedAttribute("部门", "department", "text", false, "所属部门"),
                new SeedAttribute("职位", "jobTitle", "text", false, "所属职位"),
                new SeedAttribute("状态", "status", "text", false, "Active / On Leave / Inactive"),
                new SeedAttribute("地区", "location", "text", false, "所在地区"),
                new SeedAttribute("加入日期", "joinedAt", "date", false, "加入日期"),
                new SeedAttribute("最近登录", "lastLoginAt", "datetime", false, "最近一次登录时间"),
                new SeedAttribute("创建时间", "createdAt", "datetime", false, ""),
                new SeedAttribute("更新时间", "updatedAt", "datetime", false, "")));

        seedModel("order", "订单", "订单及其明细行信息", 3, List.of(
                new SeedAttribute("ID", "id", "text", true, "主键，系统生成的唯一标识"),
                new SeedAttribute("订单编码", "orderCode", "text", true, "8 位数字或字母，可重复"),
                new SeedAttribute("行号", "lineNo", "text", true, "如 1.1、2.1，同一订单编码下唯一"),
                new SeedAttribute("订单类型", "type", "text", true, "LY / GS / KS / LS"),
                new SeedAttribute("工单号", "workCode", "text", false, "工单编号"),
                new SeedAttribute("承诺日期", "promisedDate", "date", true, "承诺交付日期"),
                new SeedAttribute("客户", "customer", "text", false, "客户名称"),
                new SeedAttribute("创建时间", "createdAt", "datetime", false, ""),
                new SeedAttribute("更新时间", "updatedAt", "datetime", false, "")));
    }

    public List<ModelView> list() {
        List<DataModel> models = modelMapper.selectList(Wrappers.<DataModel>query()
                .orderByAsc("sort_order")
                .orderByAsc("created_at")
                .orderByAsc("code"));
        Map<String, List<DataModelAttribute>> attributeMap = new HashMap<>();
        for (DataModelAttribute attribute : attributeMapper.selectList(
                Wrappers.<DataModelAttribute>query()
                        .orderByAsc("sort_order")
                        .orderByAsc("id"))) {
            attributeMap.computeIfAbsent(attribute.getModelId(), key -> new ArrayList<>())
                    .add(attribute);
        }
        return models.stream()
                .map(model -> toView(model, attributeMap.getOrDefault(model.getId(), List.of())))
                .toList();
    }

    @Transactional
    public ModelView create(ModelCreateRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("请求参数不能为空");
        }
        String code = trim(request.getCode());
        if (code.isEmpty()) {
            throw new IllegalArgumentException("建模标识不能为空");
        }
        if (!FIELD_PATTERN.matcher(code).matches()) {
            throw new IllegalArgumentException("建模标识需以字母开头，仅包含字母、数字和下划线");
        }
        Long duplicated = modelMapper.selectCount(
                Wrappers.<DataModel>lambdaQuery().eq(DataModel::getCode, code));
        if (duplicated != null && duplicated > 0) {
            throw new IllegalArgumentException("建模标识「" + code + "」已存在");
        }
        String name = trim(request.getName());
        if (name.isEmpty()) {
            throw new IllegalArgumentException("建模名称不能为空");
        }
        List<NormalizedAttribute> attributes = normalizeAttributes(request.getAttributes());

        List<DataModel> tail = modelMapper.selectList(Wrappers.<DataModel>query()
                .orderByDesc("sort_order")
                .last("LIMIT 1"));
        int sortOrder = tail.isEmpty() || tail.get(0).getSortOrder() == null
                ? 1 : tail.get(0).getSortOrder() + 1;

        DataModel model = new DataModel();
        model.setId(IdGenerator.nextId());
        model.setCode(code);
        model.setName(name);
        model.setDescription(trim(request.getDescription()));
        model.setSortOrder(sortOrder);
        modelMapper.insert(model);

        List<DataModelAttribute> saved = new ArrayList<>();
        for (int index = 0; index < attributes.size(); index++) {
            NormalizedAttribute item = attributes.get(index);
            DataModelAttribute attribute = new DataModelAttribute();
            attribute.setId(IdGenerator.nextId());
            attribute.setModelId(model.getId());
            attribute.setName(item.name());
            attribute.setField(item.field());
            attribute.setDataType(item.dataType());
            attribute.setRequired(item.required());
            attribute.setDescription(item.description());
            attribute.setSortOrder(index);
            attributeMapper.insert(attribute);
            saved.add(attribute);
        }
        return toView(modelMapper.selectById(model.getId()), saved);
    }

    @Transactional
    public ModelView update(String id, ModelUpdateRequest request) {
        DataModel model = modelMapper.selectById(id);
        if (model == null) {
            throw new IllegalArgumentException("建模不存在: " + id);
        }
        if (request == null) {
            throw new IllegalArgumentException("请求参数不能为空");
        }
        String name = trim(request.getName());
        if (name.isEmpty()) {
            throw new IllegalArgumentException("建模名称不能为空");
        }
        List<NormalizedAttribute> attributes = normalizeAttributes(request.getAttributes());

        Map<String, DataModelAttribute> pending = new HashMap<>();
        for (DataModelAttribute attribute : attributeMapper.selectList(
                Wrappers.<DataModelAttribute>lambdaQuery().eq(DataModelAttribute::getModelId, id))) {
            pending.put(attribute.getId(), attribute);
        }

        model.setName(name);
        model.setDescription(trim(request.getDescription()));
        model.setUpdatedAt(null);
        modelMapper.updateById(model);

        List<DataModelAttribute> saved = new ArrayList<>();
        for (int index = 0; index < attributes.size(); index++) {
            NormalizedAttribute item = attributes.get(index);
            DataModelAttribute target = item.id() == null ? null : pending.remove(item.id());
            boolean creating = target == null;
            if (creating) {
                target = new DataModelAttribute();
                target.setId(IdGenerator.nextId());
                target.setModelId(id);
            }
            target.setName(item.name());
            target.setField(item.field());
            target.setDataType(item.dataType());
            target.setRequired(item.required());
            target.setDescription(item.description());
            target.setSortOrder(index);
            if (creating) {
                attributeMapper.insert(target);
            } else {
                target.setUpdatedAt(null);
                attributeMapper.updateById(target);
            }
            saved.add(target);
        }
        // 本次提交中不再包含的属性视为删除
        pending.values().forEach(attribute -> attributeMapper.deleteById(attribute.getId()));

        return toView(modelMapper.selectById(id), saved);
    }

    private List<NormalizedAttribute> normalizeAttributes(List<ModelAttributeRequest> incoming) {
        if (incoming == null) {
            return List.of();
        }
        Set<String> fields = new HashSet<>();
        List<NormalizedAttribute> result = new ArrayList<>();
        for (ModelAttributeRequest item : incoming) {
            if (item == null) {
                throw new IllegalArgumentException("属性参数不能为空");
            }
            String attributeName = trim(item.getName());
            if (attributeName.isEmpty()) {
                throw new IllegalArgumentException("属性名称不能为空");
            }
            String field = trim(item.getField());
            if (field.isEmpty()) {
                throw new IllegalArgumentException("字段名不能为空");
            }
            if (!FIELD_PATTERN.matcher(field).matches()) {
                throw new IllegalArgumentException(
                        "字段名「" + field + "」格式不正确，需以字母开头，仅包含字母、数字和下划线");
            }
            if (!fields.add(field)) {
                throw new IllegalArgumentException("字段名「" + field + "」重复");
            }
            String dataType = trim(item.getDataType()).toLowerCase();
            if (dataType.isEmpty()) {
                dataType = "text";
            }
            if (!DATA_TYPES.contains(dataType)) {
                throw new IllegalArgumentException(
                        "属性「" + attributeName + "」的数据类型不支持: " + dataType);
            }
            result.add(new NormalizedAttribute(
                    item.getId(),
                    attributeName,
                    field,
                    dataType,
                    Boolean.TRUE.equals(item.getRequired()),
                    trim(item.getDescription())));
        }
        return result;
    }

    private void seedModel(String code, String name, String description, int position,
                           List<SeedAttribute> attributes) {
        Long count = modelMapper.selectCount(
                Wrappers.<DataModel>lambdaQuery().eq(DataModel::getCode, code));
        if (count != null && count > 0) {
            return;
        }
        DataModel model = new DataModel();
        model.setId(IdGenerator.nextId());
        model.setCode(code);
        model.setName(name);
        model.setDescription(description);
        model.setSortOrder(position);
        modelMapper.insert(model);
        for (int index = 0; index < attributes.size(); index++) {
            SeedAttribute seed = attributes.get(index);
            DataModelAttribute attribute = new DataModelAttribute();
            attribute.setId(IdGenerator.nextId());
            attribute.setModelId(model.getId());
            attribute.setName(seed.name());
            attribute.setField(seed.field());
            attribute.setDataType(seed.dataType());
            attribute.setRequired(seed.required());
            attribute.setDescription(seed.description());
            attribute.setSortOrder(index);
            attributeMapper.insert(attribute);
        }
    }

    private ModelView toView(DataModel model, List<DataModelAttribute> attributes) {
        List<ModelAttributeView> views = attributes.stream()
                .map(attribute -> new ModelAttributeView(
                        attribute.getId(),
                        attribute.getName(),
                        attribute.getField(),
                        attribute.getDataType(),
                        Boolean.TRUE.equals(attribute.getRequired()),
                        attribute.getDescription() == null ? "" : attribute.getDescription()))
                .toList();
        return new ModelView(
                model.getId(),
                model.getCode(),
                model.getName(),
                model.getDescription() == null ? "" : model.getDescription(),
                views.size(),
                views,
                model.getCreatedAt(),
                model.getUpdatedAt());
    }

    private String trim(String value) {
        return value == null ? "" : value.trim();
    }

    private record SeedAttribute(String name, String field, String dataType,
                                 boolean required, String description) {
    }

    private record NormalizedAttribute(String id, String name, String field, String dataType,
                                       boolean required, String description) {
    }
}
