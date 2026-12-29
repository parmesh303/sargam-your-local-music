package com.sargam.provider;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import com.sargam.config.SargamProperties;
import com.sargam.config.CacheNames;
import com.sargam.model.Dtos.Artist;
import com.sargam.model.Dtos.Suggestion;
import com.sargam.service.Text;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * Deezer public API (no key). Used only for supplementary metadata: artist images, related artists
 * and search-as-you-type suggestions. No Deezer audio is played.
 */
@Component
public class DeezerClient {

    private final RestClient http;
    private final boolean enabled;

    public DeezerClient(RestClient baseRestClient, SargamProperties props) {
        this.http = baseRestClient.mutate().baseUrl("https://api.deezer.com").build();
        this.enabled = props.deezer() == null || props.deezer().enabled();
    }

    public boolean enabled() {
        return enabled;
    }

    @Cacheable(cacheNames = CacheNames.ARTIST_IMAGE, key = "#name.toLowerCase()")
    public Optional<DeezerArtist> artist(String name) {
        if (!enabled) return Optional.empty();
        JsonNode json = get(b -> b.path("/search/artist").queryParam("q", name).queryParam("limit", 5).build());
        String wanted = Text.norm(name);
        // Deezer often has duplicate low-follower profiles; prefer the exact-name match with most fans.
        JsonNode best = null;
        for (JsonNode a : json.path("data")) {
            boolean exact = Text.norm(a.path("name").asText()).equals(wanted);
            if (best == null && !exact) continue;
            if (best == null || (exact && a.path("nb_fan").asInt() > best.path("nb_fan").asInt())) best = a;
        }
        if (best == null) best = json.path("data").path(0);
        if (best.isMissingNode()) return Optional.empty();
        JsonNode a = best;
        return Optional.of(new DeezerArtist(a.path("id").asLong(),
                new Artist(a.path("name").asText(), a.path("picture_xl").asText(a.path("picture_big").asText(null)),
                        a.path("nb_fan").asInt())));
    }

    @Cacheable(cacheNames = CacheNames.ARTIST, key = "'deezer:related:' + #artistId")
    public List<Artist> related(long artistId) {
        if (!enabled) return List.of();
        JsonNode json = get(b -> b.path("/artist/{id}/related").queryParam("limit", 12).build(artistId));
        List<Artist> out = new ArrayList<>();
        json.path("data").forEach(a -> out.add(new Artist(a.path("name").asText(),
                a.path("picture_big").asText(null), a.path("nb_fan").asInt())));
        return out;
    }

    /** Artist suggestions, most-followed first. (Deezer track search is geo-blocked in some regions, e.g. India.) */
    @Cacheable(cacheNames = CacheNames.SUGGEST, key = "'deezer:' + #query.toLowerCase()")
    public List<Suggestion> suggestArtists(String query) {
        if (!enabled) return List.of();
        JsonNode json = get(b -> b.path("/search/artist").queryParam("q", query).queryParam("limit", 8).build());
        List<JsonNode> artists = new ArrayList<>();
        json.path("data").forEach(artists::add);
        Map<String, Suggestion> out = new LinkedHashMap<>();
        artists.stream()
                .sorted((a, b) -> Integer.compare(b.path("nb_fan").asInt(), a.path("nb_fan").asInt()))
                .filter(a -> a.path("nb_fan").asInt() > 100)
                .forEach(a -> out.putIfAbsent(Text.norm(a.path("name").asText()),
                        new Suggestion("artist", a.path("name").asText(), "Artist", a.path("picture_small").asText(null))));
        return out.values().stream().limit(3).toList();
    }

    private JsonNode get(java.util.function.Function<org.springframework.web.util.UriBuilder, java.net.URI> uri) {
        JsonNode json = http.get().uri(uri).retrieve().body(JsonNode.class);
        // Deezer reports errors (incl. quota) inside a 200 response.
        if (json == null || json.has("error")) throw new ProviderUnavailableException("Deezer error");
        return json;
    }

    public record DeezerArtist(long id, Artist artist) {
    }
}
