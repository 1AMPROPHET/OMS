package com.oms.backend.init;

import com.oms.backend.service.ModelService;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(2)
@RequiredArgsConstructor
public class ModelInitializer implements ApplicationRunner {

    private final ModelService modelService;

    @Override
    public void run(ApplicationArguments args) {
        modelService.initDefaults();
    }
}
