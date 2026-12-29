package com.sargam.provider;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import com.sargam.config.SargamProperties;
import com.sargam.config.CacheNames;
import com.sargam.model.Dtos.Album;
import com.sargam.service.Text;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/** Apple Music public RSS charts (no key): most-played songs and albums for a storefront. */
@Component
public class AppleChartsClient {

    private final RestClient http;
    private final String country;

    public AppleChartsClient(RestClient baseRestClient, SargamProperties props) {
        this.http = baseRestClient.mutate().baseUrl("https://rss.marketingtools.apple.com/api/v2").build();
        this.country = props.itunes().country().toLowerCase();
    }

    /** iTunes track ids of the current top songs, in chart order. */
    @Cacheable(cacheNames = CacheNames.CHARTS, key = "'apple:songs:' + #limit")
    public List<String> topSongIds(int limit) {
        JsonNode json = feed("songs", limit);
        List<String> ids = new ArrayList<>();
        json.path("feed").path("results").forEach(r -> ids.add(r.path("id").asText()));
        return ids;
    }

    /** Most-played albums, newest release first. */
    @Cacheable(cacheNames = CacheNames.CHARTS, key = "'apple:albums:' + #limit")
    public List<Album> recentPopularAlbums(int limit) {
        JsonNode json = feed("albums", 50);
        List<AlbumWithDate> albums = new ArrayList<>();
        json.path("feed").path("results").forEach(r -> albums.add(new AlbumWithDate(
                new Album(
                        r.path("id").asText(),
                        r.path("name").asText(),
                        r.path("artistName").asText(null),
                        Text.year(r.path("releaseDate").asText(null)),
                        ItunesProvider.artwork(r.path("artworkUrl100").asText(null)),
                        null),
                r.path("releaseDate").asText(""))));
        return albums.stream()
                .sorted(Comparator.comparing(AlbumWithDate::releaseDate).reversed())
                .limit(limit)
                .map(AlbumWithDate::album)
                .toList();
    }

    private JsonNode feed(String type, int limit) {
        int size = limit <= 10 ? 10 : limit <= 25 ? 25 : limit <= 50 ? 50 : 100;
        JsonNode json = http.get()
                .uri("/{country}/music/most-played/{size}/{type}.json", country, size, type)
                .retrieve()
                .body(JsonNode.class);
        if (json == null) throw new ProviderUnavailableException("Apple charts empty");
        return json;
    }

    private record AlbumWithDate(Album album, String releaseDate) {
    }
}
