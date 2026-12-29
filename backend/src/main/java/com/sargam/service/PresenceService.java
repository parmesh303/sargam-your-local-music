package com.sargam.service;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicLong;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/**
 * Live audience counters kept in memory: visitors are "online" while their browser keeps sending heartbeats.
 * The all-time visit total is flushed to a small file so it survives restarts.
 */
@Service
public class PresenceService {

    public record Stats(long online, long listening, long visits) {}

    private static final Logger log = LoggerFactory.getLogger(PresenceService.class);
    private static final Duration ONLINE_WINDOW = Duration.ofMinutes(2);
    private static final Duration LISTENING_WINDOW = Duration.ofSeconds(75);

    /** Visitor id -> epoch millis of the last heartbeat that reported playback (0 = not listening). */
    private final Cache<String, Long> visitors = Caffeine.newBuilder()
            .expireAfterWrite(ONLINE_WINDOW)
            .maximumSize(500_000)
            .build();
    private final AtomicLong visits;
    private final Path file;
    private volatile long savedVisits;

    public PresenceService(@Value("${sargam.stats-file:data/visits.txt}") String file) {
        this.file = Path.of(file);
        this.visits = new AtomicLong(load());
        this.savedVisits = visits.get();
    }

    public Stats heartbeat(String visitorId, boolean listening, boolean newVisit) {
        visitors.asMap().merge(visitorId, listening ? System.currentTimeMillis() : 0L, Math::max);
        if (newVisit) visits.incrementAndGet();
        return stats();
    }

    public Stats stats() {
        visitors.cleanUp();
        long cutoff = System.currentTimeMillis() - LISTENING_WINDOW.toMillis();
        long listening = visitors.asMap().values().stream().filter(t -> t >= cutoff).count();
        return new Stats(visitors.estimatedSize(), listening, visits.get());
    }

    @Scheduled(fixedDelay = 60_000)
    @PreDestroy
    public void flush() {
        long current = visits.get();
        if (current == savedVisits) return;
        try {
            Files.createDirectories(file.toAbsolutePath().getParent());
            Path tmp = file.resolveSibling(file.getFileName() + ".tmp");
            Files.writeString(tmp, Long.toString(current), StandardCharsets.UTF_8);
            Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
            savedVisits = current;
        } catch (IOException e) {
            log.warn("Could not save visit count to {}: {}", file, e.getMessage());
        }
    }

    private long load() {
        try {
            return Files.exists(file) ? Long.parseLong(Files.readString(file, StandardCharsets.UTF_8).trim()) : 0L;
        } catch (IOException | NumberFormatException e) {
            log.warn("Could not read visit count from {}: {}", file, e.getMessage());
            return 0L;
        }
    }
}
