package com.sargam.service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sargam.model.Dtos.Resolved;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Songs already found on YouTube, kept on disk so each song costs YouTube search quota only once,
 * even across restarts.
 */
@Component
public class ResolveStore {

    private static final Logger log = LoggerFactory.getLogger(ResolveStore.class);
    private static final int MAX_ENTRIES = 200_000;

    private final Map<String, Resolved> entries = new ConcurrentHashMap<>();
    private final AtomicBoolean dirty = new AtomicBoolean();
    private final ObjectMapper json;
    private final Path file;

    public ResolveStore(ObjectMapper json, @Value("${sargam.resolve-file:data/youtube-resolved.json}") String file) {
        this.json = json;
        this.file = Path.of(file);
        load();
    }

    public Optional<Resolved> get(String key) {
        return Optional.ofNullable(entries.get(key));
    }

    public void put(String key, Resolved value) {
        if (entries.size() >= MAX_ENTRIES) return;
        entries.put(key, value);
        dirty.set(true);
    }

    public void putIfAbsent(String key, Resolved value) {
        if (entries.size() >= MAX_ENTRIES) return;
        if (entries.putIfAbsent(key, value) == null) dirty.set(true);
    }

    @Scheduled(fixedDelay = 30_000)
    @PreDestroy
    public void flush() {
        if (!dirty.getAndSet(false)) return;
        try {
            Files.createDirectories(file.toAbsolutePath().getParent());
            Path tmp = file.resolveSibling(file.getFileName() + ".tmp");
            json.writeValue(tmp.toFile(), entries);
            Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException e) {
            dirty.set(true);
            log.warn("Could not save YouTube resolves to {}: {}", file, e.getMessage());
        }
    }

    private void load() {
        if (!Files.exists(file)) return;
        try {
            entries.putAll(json.readValue(file.toFile(), new TypeReference<Map<String, Resolved>>() {}));
            log.info("Loaded {} saved YouTube resolves", entries.size());
        } catch (IOException e) {
            log.warn("Could not read YouTube resolves from {}: {}", file, e.getMessage());
        }
    }
}
