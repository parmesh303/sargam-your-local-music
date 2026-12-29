package com.sargam.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.function.Supplier;

import com.sargam.config.SargamProperties;
import com.sargam.model.Dtos.ProviderStatus;
import com.sargam.model.Dtos.Status;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/** Runs provider calls in parallel with a hard timeout each; one failing provider never fails the request. */
@Component
public class FanOut {

    private static final Logger log = LoggerFactory.getLogger(FanOut.class);

    private final ExecutorService executor;
    private final long timeoutMs;

    public FanOut(ExecutorService providerExecutor, SargamProperties props) {
        this.executor = providerExecutor;
        this.timeoutMs = props.providerTimeout().toMillis();
    }

    public record Outcome<T>(String name, T value, ProviderStatus status) {
        public boolean ok() {
            return status.status() == Status.OK;
        }
    }

    public <T> List<Outcome<T>> run(Map<String, Supplier<T>> tasks, java.util.function.ToIntFunction<T> counter) {
        Map<String, CompletableFuture<T>> futures = new LinkedHashMap<>();
        Map<String, Long> started = new LinkedHashMap<>();
        tasks.forEach((name, task) -> {
            started.put(name, System.nanoTime());
            futures.put(name, CompletableFuture.supplyAsync(task, executor).orTimeout(timeoutMs, TimeUnit.MILLISECONDS));
        });

        List<Outcome<T>> out = new ArrayList<>();
        futures.forEach((name, future) -> {
            try {
                T value = future.join();
                long took = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - started.get(name));
                out.add(new Outcome<>(name, value,
                        new ProviderStatus(name, Status.OK, value == null ? 0 : counter.applyAsInt(value), took)));
            } catch (CompletionException e) {
                long took = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - started.get(name));
                boolean timeout = e.getCause() instanceof TimeoutException;
                log.warn("provider_call_failed provider={} status={} tookMs={} reason={}",
                        name, timeout ? "TIMEOUT" : "ERROR", took, e.getCause() == null ? e.getMessage() : e.getCause().toString());
                out.add(new Outcome<>(name, null,
                        new ProviderStatus(name, timeout ? Status.TIMEOUT : Status.ERROR, 0, took)));
            }
        });
        return out;
    }

    /** Single guarded call; returns {@code fallback} on failure or timeout. */
    public <T> T call(String name, Supplier<T> task, T fallback) {
        Outcome<T> o = run(Map.of(name, task), v -> 1).getFirst();
        return o.ok() && o.value() != null ? o.value() : fallback;
    }

    /** Starts a guarded call without waiting; composite tasks (that fan out themselves) get double the timeout. */
    public <T> CompletableFuture<T> async(String name, Supplier<T> task, T fallback) {
        return CompletableFuture.supplyAsync(task, executor)
                .orTimeout(timeoutMs * 2, TimeUnit.MILLISECONDS)
                .exceptionally(e -> {
                    Throwable cause = e instanceof CompletionException && e.getCause() != null ? e.getCause() : e;
                    log.warn("section_failed name={} reason={}", name, cause.toString());
                    return fallback;
                })
                .thenApply(v -> v == null ? fallback : v);
    }
}
