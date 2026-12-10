package com.oms.backend.controller;

import com.oms.backend.common.ApiResponse;
import com.oms.backend.dto.LoginRequest;
import com.oms.backend.dto.RegisterRequest;
import com.oms.backend.dto.UserInfo;
import com.oms.backend.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/login")
    public ApiResponse<UserInfo> login(@Valid @RequestBody LoginRequest request) {
        UserInfo userInfo = authService.login(request.getUsername(), request.getPassword());
        return ApiResponse.success(userInfo);
    }

    @PostMapping("/register")
    public ApiResponse<UserInfo> register(@RequestBody RegisterRequest request) {
        UserInfo userInfo = authService.register(
                request.getUsername(), request.getPassword(), request.getConfirmPassword());
        return ApiResponse.success(userInfo);
    }
}
