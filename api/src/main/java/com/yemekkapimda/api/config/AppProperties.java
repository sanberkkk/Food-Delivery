package com.yemekkapimda.api.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "yk")
public record AppProperties(
        String optimizerUrl,
        double optimizerTimeLimitSec,
        int optimizerWorkers,
        int jobConcurrency,
        int jobMaxAttempts,
        String cutoffCron,
        String zone,
        String healthKey,
        int healthKeyVersion,
        boolean demoMode,
        String corsOrigins,
        int varietyPenalty,
        int maxRepeat
) {
}
