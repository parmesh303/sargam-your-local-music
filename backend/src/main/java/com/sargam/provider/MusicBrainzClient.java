package com.sargam.provider;

import java.time.Duration;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import com.sargam.config.CacheNames;
import com.sargam.model.Dtos.Credits;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * MusicBrainz (open data) for composer / lyricist credits, which commercial catalogue APIs rarely expose.
 * MusicBrainz allows 1 request/second and requires a descriptive User-Agent.
 */
@Component
public class MusicBrainzClient {

    private static final int MIN_SCORE = 85;

    private final RestClient http;
    private final Throttle throttle = new Throttle(1, Duration.ofSeconds(1));

    public MusicBrainzClient(RestClient baseRestClient) {
        this.http = baseRestClient.mutate().baseUrl("https://musicbrainz.org/ws/2").build();
    }

    @Cacheable(cacheNames = CacheNames.SONG, key = "'mb:' + #title.toLowerCase() + '|' + #artist.toLowerCase()")
    public Credits credits(String title, String artist) {
        String query = "recording:\"" + escape(title) + "\" AND artist:\"" + escape(artist) + "\"";
        JsonNode search = get(b -> b.path("/recording").queryParam("query", query).queryParam("limit", 5)
                .queryParam("fmt", "json").build());

        Set<String> composers = new LinkedHashSet<>();
        Set<String> lyricists = new LinkedHashSet<>();
        int lookups = 0;
        for (JsonNode rec : search.path("recordings")) {
            if (rec.path("score").asInt() < MIN_SCORE || lookups++ >= 2) break;
            JsonNode recording = get(b -> b.path("/recording/{id}").queryParam("inc", "work-rels+artist-rels")
                    .queryParam("fmt", "json").build(rec.path("id").asText()));
            collect(recording.path("relations"), composers, lyricists);
            for (JsonNode rel : recording.path("relations")) {
                if ("work".equals(rel.path("target-type").asText()) && composers.isEmpty() && lyricists.isEmpty()) {
                    JsonNode work = get(b -> b.path("/work/{id}").queryParam("inc", "artist-rels")
                            .queryParam("fmt", "json").build(rel.path("work").path("id").asText()));
                    collect(work.path("relations"), composers, lyricists);
                }
            }
            if (!composers.isEmpty() || !lyricists.isEmpty()) break;
        }
        return composers.isEmpty() && lyricists.isEmpty()
                ? Credits.empty()
                : new Credits(List.copyOf(composers), List.copyOf(lyricists), "MusicBrainz");
    }

    private static void collect(JsonNode relations, Set<String> composers, Set<String> lyricists) {
        for (JsonNode rel : relations) {
            String name = rel.path("artist").path("name").asText(null);
            if (name == null) continue;
            switch (rel.path("type").asText()) {
                case "composer", "music" -> composers.add(name);
                case "lyricist" -> lyricists.add(name);
                case "writer" -> {
                    composers.add(name);
                    lyricists.add(name);
                }
                default -> {
                }
            }
        }
    }

    private JsonNode get(java.util.function.Function<org.springframework.web.util.UriBuilder, java.net.URI> uri) {
        if (!throttle.tryAcquire(Duration.ofSeconds(4))) {
            throw new ProviderUnavailableException("MusicBrainz local rate limit reached");
        }
        JsonNode json = http.get().uri(uri).retrieve().body(JsonNode.class);
        if (json == null) throw new ProviderUnavailableException("MusicBrainz empty response");
        return json;
    }

    /** Escapes Lucene query syntax characters. */
    private static String escape(String s) {
        return s.replaceAll("([+\\-!(){}\\[\\]^\"~*?:\\\\/]|&&|\\|\\|)", "\\\\$1");
    }
}
