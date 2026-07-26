package com.zentro.scheduling;

import com.zentro.scheduling.appointments.PatientSeedProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(PatientSeedProperties.class)
public class ZentroSchedulingApplication {

    public static void main(String[] args) {
        SpringApplication.run(ZentroSchedulingApplication.class, args);
    }
}
