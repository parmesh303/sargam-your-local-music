package com.sargam.config;

import java.time.Duration;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import com.github.benmanes.caffeine.cache.Caffeine;
import org.springframework.cache.CacheManager;
import org.springframework.cache.caffeine.CaffeineCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class AppConfig implements WebMvcConfigurer {

    private final SargamProperties props;

    public AppConfig(SargamProperties props) {
        this.props = props;
    }

    /** Fan-out executor for parallel provider calls; virtual threads make blocking I/O cheap. */
    @Bean(destroyMethod = "close")
    public ExecutorService providerExecutor() {
        return Executors.newVirtualThreadPerTaskExecutor();
    }

    @Bean
    public CacheManager cacheManager() {
        CaffeineCacheManager manager = new CaffeineCacheManager();
        register(manager, CacheNames.SEARCH, Duration.ofMinutes(30), 5_000);
        register(manager, CacheNames.YT_SEARCH, Duration.ofHours(24), 10_000);
        register(manager, CacheNames.SUGGEST, Duration.ofMinutes(30), 5_000);
        register(manager, CacheNames.FEEDS, Duration.ofHours(6), 200);
        register(manager, CacheNames.CHARTS, Duration.ofHours(1), 10);
        register(manager, CacheNames.SONG, Duration.ofHours(6), 5_000);
        register(manager, CacheNames.ARTIST, Duration.ofHours(6), 2_000);
        register(manager, CacheNames.ARTIST_IMAGE, Duration.ofHours(24), 2_000);
        register(manager, CacheNames.ALBUM, Duration.ofHours(12), 2_000);
        register(manager, CacheNames.RESOLVE, Duration.ofHours(24), 10_000);
        register(manager, CacheNames.LOOKUP, Duration.ofHours(6), 10_000);
        register(manager, CacheNames.TOPIC_CHANNEL, Duration.ofDays(7), 5_000);
        register(manager, CacheNames.CREDITS, Duration.ofDays(7), 10_000);
        return manager;
    }

    private static void register(CaffeineCacheManager manager, String name, Duration ttl, long maxSize) {
        manager.registerCustomCache(name,
                Caffeine.newBuilder().expireAfterWrite(ttl).maximumSize(maxSize).recordStats().build());
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins(props.corsAllowedOrigins().toArray(String[]::new))
                .allowedMethods("GET", "POST")
                .maxAge(3600);
    }
}
