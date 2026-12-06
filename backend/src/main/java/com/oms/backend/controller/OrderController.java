package com.oms.backend.controller;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.oms.backend.common.ApiResponse;
import com.oms.backend.entity.Order;
import com.oms.backend.service.OrderService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/orders")
@RequiredArgsConstructor
public class OrderController {

    private final OrderService orderService;

    @GetMapping
    public ApiResponse<Page<Order>> page(@RequestParam(defaultValue = "1") long current,
                                         @RequestParam(defaultValue = "10") long size) {
        Page<Order> page = orderService.page(new Page<>(current, size),
                Wrappers.<Order>lambdaQuery().orderByDesc(Order::getId));
        return ApiResponse.success(page);
    }

    @GetMapping("/{id}")
    public ApiResponse<Order> detail(@PathVariable Long id) {
        Order order = orderService.getById(id);
        if (order == null) {
            throw new IllegalArgumentException("订单不存在: " + id);
        }
        return ApiResponse.success(order);
    }

    @PostMapping
    public ApiResponse<Order> create(@Valid @RequestBody Order order) {
        order.setId(null);
        orderService.save(order);
        return ApiResponse.success(order);
    }

    @PutMapping("/{id}")
    public ApiResponse<Order> update(@PathVariable Long id, @Valid @RequestBody Order order) {
        order.setId(id);
        orderService.updateById(order);
        return ApiResponse.success(orderService.getById(id));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        orderService.removeById(id);
        return ApiResponse.success();
    }
}
