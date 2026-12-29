package com.sargam.config;

import java.net.http.HttpClient;
import java.time.Duration;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration
public class HttpConfig {

    /** Shared outbound client with strict timeouts; providers derive their own via {@code mutate()}. */
    @Bean
    public RestClient baseRestClient() {
        HttpClient http = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(2))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofSeconds(4));
        return RestClient.builder()
                .requestFactory(factory)
                .defaultHeader("User-Agent", "Sargam/0.1 (+https://sargam.example)")
                .build();
    }
}
