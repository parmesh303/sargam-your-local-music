package com.sargam.config;

import java.time.Duration;
import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("sargam")
public record SargamProperties(
        List<String> corsAllowedOrigins,
        String internalToken,
        @DefaultValue("5s") Duration providerTimeout,
        RateLimit rateLimit,
        Itunes itunes,
        YouTube youtube,
        Spotify spotify,
        Deezer deezer) {

    public record RateLimit(@DefaultValue("120") int requestsPerMinute,
                            @DefaultValue("30") int expensiveRequestsPerMinute) {
    }

    public record Itunes(@DefaultValue("IN") String country, @DefaultValue("18") int callsPerMinute) {
    }

    public record YouTube(String apiKey, @DefaultValue("IN") String region) {
        public boolean enabled() {
            return apiKey != null && !apiKey.isBlank();
        }
    }

    public record Spotify(String clientId, String clientSecret, @DefaultValue("IN") String market) {
        public boolean enabled() {
            return clientId != null && !clientId.isBlank() && clientSecret != null && !clientSecret.isBlank();
        }
    }

    public record Deezer(@DefaultValue("true") boolean enabled) {
    }
}
