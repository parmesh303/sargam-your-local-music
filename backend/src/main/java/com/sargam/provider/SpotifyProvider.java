package com.sargam.provider;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;

import com.sargam.config.SargamProperties;
import com.sargam.config.CacheNames;
import com.sargam.model.Provider;
import com.sargam.model.ProviderTrack;
import com.sargam.service.Text;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;

/** Spotify Web API via the client-credentials flow (catalogue metadata only; playback uses Spotify's embed). */
@Component
public class SpotifyProvider implements MusicProvider {

    private static final Pattern SPOTIFY_ID = Pattern.compile("[A-Za-z0-9]{22}");
    // Development-mode apps are capped at small page sizes.
    private static final int MAX_LIMIT = 10;

    private final RestClient api;
    private final RestClient accounts;
    private final SargamProperties.Spotify config;
    private volatile String token;
    private volatile Instant tokenExpiry = Instant.EPOCH;

    public SpotifyProvider(RestClient baseRestClient, SargamProperties props) {
        this.api = baseRestClient.mutate().baseUrl("https://api.spotify.com/v1").build();
        this.accounts = baseRestClient.mutate().baseUrl("https://accounts.spotify.com").build();
        this.config = props.spotify();
    }

    @Override
    public Provider id() {
        return Provider.SPOTIFY;
    }

    @Override
    public boolean enabled() {
        return config.enabled();
    }

    @Override
    @Cacheable(cacheNames = CacheNames.SEARCH, key = "'spotify:' + #query")
    public List<ProviderTrack> search(SearchQuery query) {
        String q = query.text();
        if (query.yearFrom() != null) {
            q += " year:" + query.yearFrom() + (query.yearTo() != null ? "-" + query.yearTo() : "");
        }
        String finalQ = q;
        JsonNode json = call(b -> b.path("/search")
                .queryParam("q", finalQ)
                .queryParam("type", "track")
                .queryParam("market", config.market())
                .queryParam("limit", Math.min(query.limit(), MAX_LIMIT))
                .build());
        List<ProviderTrack> out = new ArrayList<>();
        for (JsonNode t : json.path("tracks").path("items")) {
            if (!t.isNull()) out.add(toTrack(t));
        }
        return out;
    }

    @Override
    @Cacheable(cacheNames = CacheNames.LOOKUP, key = "'spotify:' + #providerId")
    public Optional<ProviderTrack> lookup(String providerId) {
        if (!SPOTIFY_ID.matcher(providerId).matches()) return Optional.empty();
        JsonNode json = call(b -> b.path("/tracks/{id}").queryParam("market", config.market()).build(providerId));
        return json.hasNonNull("id") ? Optional.of(toTrack(json)) : Optional.empty();
    }

    private JsonNode call(java.util.function.Function<org.springframework.web.util.UriBuilder, java.net.URI> uri) {
        if (!enabled()) throw new ProviderUnavailableException("Spotify not configured");
        return api.get()
                .uri(uri)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken())
                .retrieve()
                .onStatus(HttpStatusCode::isError, (req, res) -> {
                    if (res.getStatusCode().value() == 401) tokenExpiry = Instant.EPOCH;
                    throw new ProviderUnavailableException("Spotify HTTP " + res.getStatusCode().value());
                })
                .body(JsonNode.class);
    }

    private String accessToken() {
        if (token != null && Instant.now().isBefore(tokenExpiry)) return token;
        synchronized (this) {
            if (token != null && Instant.now().isBefore(tokenExpiry)) return token;
            var form = new LinkedMultiValueMap<String, String>();
            form.add("grant_type", "client_credentials");
            JsonNode json = accounts.post()
                    .uri("/api/token")
                    .headers(h -> h.setBasicAuth(config.clientId(), config.clientSecret()))
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (req, res) -> {
                        throw new ProviderUnavailableException("Spotify auth HTTP " + res.getStatusCode().value());
                    })
                    .body(JsonNode.class);
            if (json == null || !json.hasNonNull("access_token")) {
                throw new ProviderUnavailableException("Spotify auth returned no token");
            }
            token = json.path("access_token").asText();
            tokenExpiry = Instant.now().plusSeconds(Math.max(60, json.path("expires_in").asLong(3600) - 60));
            return token;
        }
    }

    private static ProviderTrack toTrack(JsonNode t) {
        List<String> artists = new ArrayList<>();
        t.path("artists").forEach(a -> artists.add(a.path("name").asText()));
        JsonNode album = t.path("album");
        JsonNode images = album.path("images");
        String rawTitle = t.path("name").asText();
        String albumName = album.path("name").asText(null);
        return new ProviderTrack(
                Provider.SPOTIFY,
                t.path("id").asText(),
                Text.cleanTitle(rawTitle),
                artists,
                albumName != null && Text.albumFromTitle(rawTitle) != null ? Text.albumFromTitle(rawTitle) : albumName,
                album.path("id").asText(null),
                Text.year(album.path("release_date").asText(null)),
                images.isEmpty() ? null : images.path(0).path("url").asText(null),
                t.hasNonNull("duration_ms") ? t.path("duration_ms").asLong() : null,
                t.path("preview_url").asText(null),
                t.path("external_urls").path("spotify").asText(null),
                null,
                true,
                rawTitle + " " + String.join(" ", artists) + " " + (albumName == null ? "" : albumName),
                false);
    }
}
