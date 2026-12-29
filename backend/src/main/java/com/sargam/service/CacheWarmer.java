package com.sargam.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/** Pre-builds the home feed after startup so the first visitor doesn't pay for ~10 provider calls. */
@Component
public class CacheWarmer {

    private static final Logger log = LoggerFactory.getLogger(CacheWarmer.class);

    private final HomeService home;

    public CacheWarmer(HomeService home) {
        this.home = home;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void warm() {
        Thread.ofVirtual().name("cache-warmer").start(() -> {
            long start = System.currentTimeMillis();
            try {
                var feed = home.home();
                log.info("home_feed_warmed sections={} chartSongs={} tookMs={}",
                        feed.sections().size(), feed.charts().size(), System.currentTimeMillis() - start);
            } catch (RuntimeException e) {
                log.warn("home_feed_warm_failed reason={}", e.toString());
            }
        });
    }
}
