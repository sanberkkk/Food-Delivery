package com.yemekkapimda.api.planning;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.stereotype.Component;

import java.lang.management.ManagementFactory;
import java.util.Optional;

/**
 * Kuyruk tüketicisi. Her API örneğinde çalışır; SKIP LOCKED sayesinde aynı iş iki kez alınmaz.
 * Paralellik = jobExecutor havuz boyutu (yk.job-concurrency).
 */
@Component
public class JobWorker {
    private static final Logger log = LoggerFactory.getLogger(JobWorker.class);

    private final OptimizationJobService jobs;
    private final ThreadPoolTaskExecutor executor;
    private final String workerId = ManagementFactory.getRuntimeMXBean().getName();

    public JobWorker(OptimizationJobService jobs, ThreadPoolTaskExecutor jobExecutor) {
        this.jobs = jobs;
        this.executor = jobExecutor;
    }

    @Scheduled(fixedDelay = 1000, initialDelay = 3000)
    public void poll() {
        while (executor.getActiveCount() < executor.getMaxPoolSize()) {
            Optional<OptimizationJobService.Job> job = jobs.claim(workerId);
            if (job.isEmpty()) {
                return;
            }
            try {
                executor.execute(() -> jobs.process(job.get()));
            } catch (TaskRejectedException e) {
                jobs.requeue(job.get().id());
                return;
            }
        }
    }

    @Scheduled(fixedDelay = 60_000, initialDelay = 30_000)
    public void reap() {
        int n = jobs.reapStale();
        if (n > 0) {
            log.warn("{} takılı iş yeniden kuyruğa alındı", n);
        }
    }
}
