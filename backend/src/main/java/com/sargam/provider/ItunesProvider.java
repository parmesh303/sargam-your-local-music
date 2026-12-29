package com.sargam.provider;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;

import com.sargam.config.SargamProperties;
import com.sargam.config.CacheNames;
import com.sargam.model.Dtos.Album;
import com.sargam.model.Provider;
import com.sargam.model.ProviderTrack;
import com.sargam.service.Text;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriBuilder;

/** iTunes Search API (no key). Apple limits it to roughly 20 calls/minute per IP, so every call is throttled. */
@Component
public class ItunesProvider implements MusicProvider {

    private static final Pattern NUMERIC_ID = Pattern.compile("\\d{1,15}");
    private static final Duration THROTTLE_WAIT = Duration.ofSeconds(3);

    private final RestClient http;
    private final ObjectMapper mapper;
    private final String country;
    private final Throttle throttle;

    public ItunesProvider(RestClient baseRestClient, ObjectMapper mapper, SargamProperties props) {
        this.http = baseRestClient.mutate().baseUrl("https://itunes.apple.com").build();
        this.mapper = mapper;
        this.country = props.itunes().country();
        this.throttle = Throttle.perMinute(props.itunes().callsPerMinute());
    }

    @Override
    public Provider id() {
        return Provider.ITUNES;
    }

    @Override
    public boolean enabled() {
        return true;
    }

    @Override
    @Cacheable(cacheNames = CacheNames.SEARCH, key = "'itunes:' + #query")
    public List<ProviderTrack> search(SearchQuery query) {
        return doSearch(query, THROTTLE_WAIT);
    }

    /** Search-as-you-type variant: gives up immediately instead of queueing behind the rate limit. */
    @Cacheable(cacheNames = CacheNames.SUGGEST, key = "'itunes:' + #query")
    public List<ProviderTrack> quickSearch(SearchQuery query) {
        return doSearch(query, Duration.ZERO);
    }

    private List<ProviderTrack> doSearch(SearchQuery query, Duration wait) {
        JsonNode json = get(b -> b.path("/search")
                .queryParam("term", query.text())
                .queryParam("country", country)
                .queryParam("media", "music")
                .queryParam("entity", "song")
                .queryParam("limit", Math.min(query.limit(), 200))
                .build(), wait);
        return tracks(json);
    }

    @Override
    @Cacheable(cacheNames = CacheNames.LOOKUP, key = "'itunes:' + #providerId")
    public Optional<ProviderTrack> lookup(String providerId) {
        if (!NUMERIC_ID.matcher(providerId).matches()) return Optional.empty();
        return lookupMany(List.of(providerId)).stream().findFirst();
    }

    /** Batch lookup of up to 200 track ids in a single call. */
    public List<ProviderTrack> lookupMany(List<String> ids) {
        List<String> valid = ids.stream().filter(id -> NUMERIC_ID.matcher(id).matches()).limit(200).toList();
        if (valid.isEmpty()) return List.of();
        JsonNode json = get(b -> b.path("/lookup")
                .queryParam("id", String.join(",", valid))
                .queryParam("country", country)
                .build());
        return tracks(json);
    }

    @Cacheable(cacheNames = CacheNames.ALBUM, key = "'itunes:' + #albumId")
    public Optional<AlbumWithTracks> album(String albumId) {
        if (!NUMERIC_ID.matcher(albumId).matches()) return Optional.empty();
        JsonNode json = get(b -> b.path("/lookup")
                .queryParam("id", albumId)
                .queryParam("entity", "song")
                .queryParam("country", country)
                .queryParam("limit", 200)
                .build());
        Album album = null;
        for (JsonNode r : json.path("results")) {
            if ("collection".equals(r.path("wrapperType").asText())) {
                album = toAlbum(r);
                break;
            }
        }
        if (album == null) return Optional.empty();
        return Optional.of(new AlbumWithTracks(album, json.path("results").path(0).path("collectionViewUrl").asText(null),
                tracks(json)));
    }

    @Cacheable(cacheNames = CacheNames.ARTIST, key = "'itunes:songs:' + #artist + ':' + #limit")
    public List<ProviderTrack> artistSongs(String artist, int limit) {
        JsonNode json = get(b -> b.path("/search")
                .queryParam("term", artist)
                .queryParam("country", country)
                .queryParam("media", "music")
                .queryParam("entity", "song")
                .queryParam("attribute", "artistTerm")
                .queryParam("limit", limit)
                .build());
        return tracks(json);
    }

    @Cacheable(cacheNames = CacheNames.ARTIST, key = "'itunes:albums:' + #artist + ':' + #limit")
    public List<Album> artistAlbums(String artist, int limit) {
        JsonNode json = get(b -> b.path("/search")
                .queryParam("term", artist)
                .queryParam("country", country)
                .queryParam("media", "music")
                .queryParam("entity", "album")
                .queryParam("attribute", "artistTerm")
                .queryParam("limit", limit)
                .build());
        List<Album> albums = new ArrayList<>();
        for (JsonNode r : json.path("results")) {
            if ("collection".equals(r.path("wrapperType").asText())) albums.add(toAlbum(r));
        }
        return albums;
    }

    public record AlbumWithTracks(Album album, String externalUrl, List<ProviderTrack> tracks) {
    }

    private JsonNode get(java.util.function.Function<UriBuilder, java.net.URI> uri) {
        return get(uri, THROTTLE_WAIT);
    }

    private JsonNode get(java.util.function.Function<UriBuilder, java.net.URI> uri, Duration wait) {
        if (!throttle.tryAcquire(wait)) {
            throw new ProviderUnavailableException("iTunes local rate limit reached");
        }
        // iTunes replies with text/javascript, so parse the body ourselves.
        String body = http.get().uri(uri).retrieve().body(String.class);
        try {
            return mapper.readTree(body == null ? "{}" : body);
        } catch (Exception e) {
            throw new ProviderUnavailableException("iTunes returned invalid JSON");
        }
    }

    private static List<ProviderTrack> tracks(JsonNode json) {
        List<ProviderTrack> out = new ArrayList<>();
        for (JsonNode r : json.path("results")) {
            if ("track".equals(r.path("wrapperType").asText()) && "song".equals(r.path("kind").asText())) {
                out.add(toTrack(r));
            }
        }
        return out;
    }

    private static ProviderTrack toTrack(JsonNode r) {
        String rawTitle = r.path("trackName").asText();
        String album = r.path("collectionName").asText(null);
        // Singles are often named "Song (From \"Movie\")"; the movie is what users browse by.
        String movie = Text.albumFromTitle(rawTitle) != null ? Text.albumFromTitle(rawTitle) : Text.albumFromTitle(album);
        return new ProviderTrack(
                Provider.ITUNES,
                r.path("trackId").asText(),
                Text.cleanTitle(rawTitle),
                Text.splitArtists(r.path("artistName").asText()),
                movie != null ? movie : cleanAlbum(album),
                r.path("collectionId").asText(null),
                Text.year(r.path("releaseDate").asText(null)),
                artwork(r.path("artworkUrl100").asText(null)),
                r.hasNonNull("trackTimeMillis") ? r.path("trackTimeMillis").asLong() : null,
                r.path("previewUrl").asText(null),
                r.path("trackViewUrl").asText(null),
                r.path("primaryGenreName").asText(null),
                true,
                rawTitle + " " + r.path("artistName").asText() + " " + (album == null ? "" : album),
                false);
    }

    private static Album toAlbum(JsonNode r) {
        return new Album(
                r.path("collectionId").asText(),
                cleanAlbum(r.path("collectionName").asText()),
                r.path("artistName").asText(null),
                Text.year(r.path("releaseDate").asText(null)),
                artwork(r.path("artworkUrl100").asText(null)),
                r.hasNonNull("trackCount") ? r.path("trackCount").asInt() : null);
    }

    public static String artwork(String url100) {
        return url100 == null ? null : url100.replace("100x100bb", "600x600bb");
    }

    /** "Aashiqui 2 (Original Motion Picture Soundtrack)" -> "Aashiqui 2". */
    static String cleanAlbum(String album) {
        if (album == null) return null;
        String a = album.replaceAll("(?i)\\s*[(\\[](original\\s+)?(motion\\s+picture\\s+)?soundtrack[)\\]]", "")
                .replaceAll("(?i)\\s*-\\s*single$", "")
                .replaceAll("(?i)\\s*-\\s*ep$", "")
                .trim();
        return a.isEmpty() ? album : a;
    }
}
