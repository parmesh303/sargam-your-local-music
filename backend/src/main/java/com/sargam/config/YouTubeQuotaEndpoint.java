package com.sargam.config;

import com.sargam.provider.YouTubeProvider;
import com.sargam.provider.YouTubeProvider.QuotaSnapshot;
import org.springframework.boot.actuate.endpoint.annotation.Endpoint;
import org.springframework.boot.actuate.endpoint.annotation.ReadOperation;
import org.springframework.stereotype.Component;

/** {@code GET /actuator/youtubequota} on the management port. */
@Component
@Endpoint(id = "youtubequota")
public class YouTubeQuotaEndpoint {

    private final YouTubeProvider youtube;

    public YouTubeQuotaEndpoint(YouTubeProvider youtube) {
        this.youtube = youtube;
    }

    @ReadOperation
    public QuotaSnapshot quota() {
        return youtube.snapshot();
    }
}
