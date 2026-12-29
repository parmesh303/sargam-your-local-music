package com.sargam.provider;

import java.time.Duration;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;

/**
 * Smooth outbound rate limiter: one permit released every {@code 60s / callsPerMinute}.
 * Used for providers with strict per-IP limits (iTunes ~20/min, MusicBrainz 1/s).
 */
public final class Throttle {

    private final Semaphore permits;
    private final long intervalNanos;
    private final int max;
    private long lastRefill = System.nanoTime();

    public Throttle(int callsPerInterval, Duration interval) {
        this.max = Math.max(1, callsPerInterval);
        this.permits = new Semaphore(max);
        this.intervalNanos = interval.toNanos() / max;
    }

    public static Throttle perMinute(int calls) {
        return new Throttle(calls, Duration.ofMinutes(1));
    }

    public boolean tryAcquire(Duration wait) {
        long deadline = System.nanoTime() + wait.toNanos();
        while (true) {
            refill();
            if (permits.tryAcquire()) return true;
            if (System.nanoTime() >= deadline) return false;
            try {
                TimeUnit.MILLISECONDS.sleep(Math.min(200, Math.max(1, TimeUnit.NANOSECONDS.toMillis(intervalNanos))));
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return false;
            }
        }
    }

    private synchronized void refill() {
        long now = System.nanoTime();
        long earned = (now - lastRefill) / intervalNanos;
        if (earned > 0) {
            int room = max - permits.availablePermits();
            permits.release((int) Math.min(earned, room));
            lastRefill += earned * intervalNanos;
        }
    }
}
