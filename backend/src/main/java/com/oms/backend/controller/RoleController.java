package com.oms.backend.controller;

import com.oms.backend.common.ApiResponse;
import com.oms.backend.dto.RoleCreateRequest;
import com.oms.backend.dto.RoleMenusRequest;
import com.oms.backend.dto.RoleView;
import com.oms.backend.service.RoleService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/roles")
@RequiredArgsConstructor
public class RoleController {

    private final RoleService roleService;

    @GetMapping
    public ApiResponse<List<RoleView>> list() {
        return ApiResponse.success(roleService.list());
    }

    @PostMapping
    public ApiResponse<RoleView> create(@RequestBody RoleCreateRequest request) {
        return ApiResponse.success(roleService.create(request));
    }

    @PutMapping("/{code}")
    public ApiResponse<RoleView> update(@PathVariable String code,
                                        @RequestBody RoleMenusRequest request) {
        return ApiResponse.success(roleService.update(code, request.getMenus()));
    }

    @DeleteMapping("/{code}")
    public ApiResponse<Void> delete(@PathVariable String code) {
        roleService.delete(code);
        return ApiResponse.success();
    }
}
