package com.sargam.config;

import java.net.http.HttpClient;
import java.time.Duration;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration
public class HttpConfig {

    /**
     * Shared outbound client. Provider fan-out has its own outer deadline; these transport
     * timeouts allow ordinary provider responses time to arrive while still bounding stalled I/O.
     */
    @Bean
    public RestClient baseRestClient() {
        HttpClient http = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofSeconds(8));
        return RestClient.builder()
                .requestFactory(factory)
                .defaultHeader("User-Agent", "Sargam/0.1 (+https://sargam.example)")
                .build();
    }
}
