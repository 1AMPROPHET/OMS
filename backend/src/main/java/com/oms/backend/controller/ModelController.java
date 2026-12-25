package com.oms.backend.controller;

import com.oms.backend.common.ApiResponse;
import com.oms.backend.dto.ModelCreateRequest;
import com.oms.backend.dto.ModelUpdateRequest;
import com.oms.backend.dto.ModelView;
import com.oms.backend.service.ModelService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/models")
@RequiredArgsConstructor
public class ModelController {

    private final ModelService modelService;

    @GetMapping
    public ApiResponse<List<ModelView>> list() {
        return ApiResponse.success(modelService.list());
    }

    @PostMapping
    public ApiResponse<ModelView> create(@RequestBody ModelCreateRequest request) {
        return ApiResponse.success(modelService.create(request));
    }

    @PutMapping("/{id}")
    public ApiResponse<ModelView> update(@PathVariable String id,
                                         @RequestBody ModelUpdateRequest request) {
        return ApiResponse.success(modelService.update(id, request));
    }
}
