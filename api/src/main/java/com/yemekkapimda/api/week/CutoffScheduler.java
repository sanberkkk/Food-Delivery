package com.yemekkapimda.api.week;

import com.yemekkapimda.api.planning.OptimizationJobService;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;

/** Cut-off zamanı geçen haftayı otomatik kilitler. ShedLock: birden çok örnekte tek çalışma. */
@Component
public class CutoffScheduler {
    private static final Logger log = LoggerFactory.getLogger(CutoffScheduler.class);
    private final WeekService weeks;
    private final OptimizationJobService jobs;

    public CutoffScheduler(WeekService weeks, OptimizationJobService jobs) {
        this.weeks = weeks;
        this.jobs = jobs;
    }

    @Scheduled(cron = "${yk.cutoff-cron}", zone = "${yk.zone}")
    @SchedulerLock(name = "weekly-cutoff", lockAtLeastFor = "PT30S", lockAtMostFor = "PT10M")
    public void cutoff() {
        WeekService.Week w = weeks.current();
        if (w.status() == WeekStatus.DRAFT && !OffsetDateTime.now().isBefore(w.cutoffAt())) {
            int n = jobs.lockAndEnqueue(w.id(), "cutoff-scheduler");
            log.info("hafta {} kilitlendi, {} hub işi kuyrukta", w.id(), n);
        }
    }
}
