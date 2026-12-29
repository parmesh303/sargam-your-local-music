package com.sargam.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;

class SingleFlightTest {

    @Test
    void concurrentCallersShareOneLoad() throws Exception {
        SingleFlight<String> flight = new SingleFlight<>();
        AtomicInteger loads = new AtomicInteger();
        AtomicInteger shared = new AtomicInteger();
        CountDownLatch release = new CountDownLatch(1);
        CountDownLatch joined = new CountDownLatch(19);

        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            List<Future<String>> results = new ArrayList<>();
            for (int i = 0; i < 20; i++) {
                results.add(pool.submit(() -> flight.run("kesariya", () -> {
                    loads.incrementAndGet();
                    try {
                        release.await(2, TimeUnit.SECONDS);
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    }
                    return "NJAv_7lHUIU";
                }, () -> {
                    shared.incrementAndGet();
                    joined.countDown();
                })));
            }
            assertThat(joined.await(2, TimeUnit.SECONDS)).isTrue();
            release.countDown();
            for (Future<String> r : results) assertThat(r.get()).isEqualTo("NJAv_7lHUIU");
        } finally {
            release.countDown();
        }
        assertThat(loads.get()).isEqualTo(1);
        assertThat(shared.get()).isEqualTo(19);
    }

    @Test
    void failuresAreNotRemembered() {
        SingleFlight<String> flight = new SingleFlight<>();
        assertThatThrownBy(() -> flight.run("k", () -> {
            throw new IllegalStateException("quota");
        }, () -> { })).isInstanceOf(IllegalStateException.class);
        assertThat(flight.run("k", () -> "ok", () -> { })).isEqualTo("ok");
    }
}
