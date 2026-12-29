package com.sargam.provider;

import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import com.sargam.config.SargamProperties;
import com.sargam.config.CacheNames;
import com.sargam.model.Dtos.Credits;
import com.sargam.model.Provider;
import com.sargam.model.ProviderTrack;
import com.sargam.service.SingleFlight;
import com.sargam.service.Text;
import com.fasterxml.jackson.databind.JsonNode;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.HtmlUtils;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * YouTube Data API v3. Default quota is 10,000 units/day and search costs 100 units,
 * so this adapter keeps its own daily budget and fails fast (isolated) once it is spent.
 */
@Component
public class YouTubeProvider implements MusicProvider {

    private static final Pattern VIDEO_ID = Pattern.compile("[A-Za-z0-9_-]{11}");
    private static final Pattern ISO_DURATION = Pattern.compile("PT(?:(\\d+)H)?(?:(\\d+)M)?(?:(\\d+)S)?");
    private static final Pattern TITLE_NOISE = Pattern.compile(
            "(?i)\\b(full\\s+video\\s+song|full\\s+video|video\\s+song|full\\s+song|official\\s+(music\\s+)?video|"
                    + "lyrical(\\s+video)?|lyric(s)?\\s+video|with\\s+lyrics|official\\s+audio|audio\\s+song|4k|hd)\\b\\s*:?");
    private static final Set<String> OFFICIAL_CHANNELS = Set.of(
            "t-series", "sony music india", "zee music company", "tips official", "tips music", "saregama music",
            "saregama", "yrf", "speed records", "times music", "eros now music", "shemaroo filmi gaane",
            "venus", "ultra bollywood", "universal music india", "white hill music", "desi music factory",
            "rajshri", "goldmines gaane sune ansune", "t-series bhakti sagar", "aditya music");
    private static final int SEARCH_COST = 100;
    /** Every label-delivered YouTube Music track description starts with this line. */
    public static final String ART_TRACK_MARKER = "Provided to YouTube by";
    private static final int LIST_COST = 1;
    private static final String MUSIC_CATEGORY = "10";
    private static final String BASE_URL = "https://www.googleapis.com/youtube/v3";
    private static final Logger log = LoggerFactory.getLogger(YouTubeProvider.class);

    private final RestClient http;
    private final SargamProperties.YouTube config;
    private final MeterRegistry meters;
    private final int dailyBudget = 9_000;
    private final AtomicInteger unitsUsed = new AtomicInteger();
    private volatile LocalDate budgetDay = today();
    /** Google has a separate "search queries per day" limit; once hit, only search is blocked until reset. */
    private volatile LocalDate searchBlockedDay;
    private final SingleFlight<JsonNode> inFlight = new SingleFlight<>();
    private final Map<String, AtomicLong> callsToday = new ConcurrentHashMap<>();
    private final AtomicLong sharedToday = new AtomicLong();
    private final AtomicLong blockedToday = new AtomicLong();
    private final AtomicLong errorsToday = new AtomicLong();
    private final AtomicBoolean warnedToday = new AtomicBoolean();

    public YouTubeProvider(RestClient baseRestClient, SargamProperties props, MeterRegistry meters) {
        this.http = baseRestClient;
        this.config = props.youtube();
        this.meters = meters;
        Gauge.builder("sargam.youtube.quota.used", this, p -> p.snapshot().unitsUsed())
                .description("YouTube Data API units used today (resets midnight Pacific)").register(meters);
        Gauge.builder("sargam.youtube.quota.remaining", this, p -> p.snapshot().unitsRemaining()).register(meters);
        Gauge.builder("sargam.youtube.search.blocked", this, p -> p.searchAvailable() ? 0 : 1).register(meters);
    }

    @Override
    public Provider id() {
        return Provider.YOUTUBE;
    }

    @Override
    public boolean enabled() {
        return config.enabled();
    }

    @Override
    @Cacheable(cacheNames = CacheNames.YT_SEARCH, key = "'youtube:' + #query")
    public List<ProviderTrack> search(SearchQuery query) {
        return searchVideos(query.text(), Math.min(query.limit(), 50), null);
    }

    /** Searches only inside one channel, e.g. an artist's auto-generated "Artist - Topic" (YouTube Music) channel. */
    @Cacheable(cacheNames = CacheNames.YT_SEARCH, key = "'youtube:ch:' + #channelId + ':' + #text")
    public List<ProviderTrack> searchChannel(String channelId, String text, int limit) {
        return searchVideos(text, Math.min(limit, 25), channelId);
    }

    /** Id of the artist's YouTube Music "Artist - Topic" channel, if YouTube has one. */
    @Cacheable(cacheNames = CacheNames.TOPIC_CHANNEL, key = "#artist.toLowerCase()")
    public Optional<String> topicChannelId(String artist) {
        JsonNode json = call(SEARCH_COST, b -> b.path("/search")
                .queryParam("part", "snippet")
                .queryParam("type", "channel")
                .queryParam("maxResults", 5)
                .queryParam("q", artist + " - Topic")
                .build());
        String wanted = Text.norm(artist + " topic");
        for (JsonNode item : json.path("items")) {
            String title = HtmlUtils.htmlUnescape(item.path("snippet").path("channelTitle").asText());
            if (title.endsWith(" - Topic") && Text.norm(title).equals(wanted)) {
                return Optional.ofNullable(item.path("id").path("channelId").asText(null));
            }
        }
        return Optional.empty();
    }

    private List<ProviderTrack> searchVideos(String text, int limit, String channelId) {
        JsonNode json = call(SEARCH_COST, b -> {
            b.path("/search")
                    .queryParam("part", "snippet")
                    .queryParam("type", "video")
                    .queryParam("videoEmbeddable", "true")
                    .queryParam("maxResults", limit)
                    .queryParam("q", text);
            if (channelId != null) {
                b.queryParam("channelId", channelId);
            } else {
                b.queryParam("videoCategoryId", MUSIC_CATEGORY)
                        .queryParam("regionCode", config.region())
                        .queryParam("relevanceLanguage", "hi");
            }
            return b.build();
        });
        List<String> ids = new ArrayList<>();
        Map<String, JsonNode> snippets = new HashMap<>();
        for (JsonNode item : json.path("items")) {
            String id = item.path("id").path("videoId").asText(null);
            if (id != null) {
                ids.add(id);
                snippets.put(id, item.path("snippet"));
            }
        }
        Map<String, Long> durations = durations(ids);
        return ids.stream().map(id -> toTrack(id, snippets.get(id), durations.get(id))).toList();
    }

    @Override
    @Cacheable(cacheNames = CacheNames.LOOKUP, key = "'youtube:' + #providerId")
    public Optional<ProviderTrack> lookup(String providerId) {
        if (!VIDEO_ID.matcher(providerId).matches()) return Optional.empty();
        JsonNode json = call(LIST_COST, b -> b.path("/videos")
                .queryParam("part", "snippet,contentDetails")
                .queryParam("id", providerId)
                .build());
        JsonNode item = json.path("items").path(0);
        if (item.isMissingNode()) return Optional.empty();
        return Optional.of(toTrack(providerId, item.path("snippet"), parseDuration(item.path("contentDetails").path("duration").asText())));
    }

    @Cacheable(cacheNames = CacheNames.CHARTS, key = "'youtube:trending:' + #limit")
    public List<ProviderTrack> trending(int limit) {
        JsonNode json = call(LIST_COST, b -> b.path("/videos")
                .queryParam("part", "snippet,contentDetails")
                .queryParam("chart", "mostPopular")
                .queryParam("videoCategoryId", MUSIC_CATEGORY)
                .queryParam("regionCode", config.region())
                .queryParam("maxResults", Math.min(limit, 50))
                .build());
        List<ProviderTrack> out = new ArrayList<>();
        for (JsonNode item : json.path("items")) {
            out.add(toTrack(item.path("id").asText(), item.path("snippet"),
                    parseDuration(item.path("contentDetails").path("duration").asText())));
        }
        return out;
    }

    private Map<String, Long> durations(List<String> ids) {
        if (ids.isEmpty()) return Map.of();
        try {
            JsonNode json = call(LIST_COST, b -> b.path("/videos")
                    .queryParam("part", "contentDetails")
                    .queryParam("id", String.join(",", ids))
                    .build());
            Map<String, Long> out = new HashMap<>();
            for (JsonNode item : json.path("items")) {
                out.put(item.path("id").asText(), parseDuration(item.path("contentDetails").path("duration").asText()));
            }
            return out;
        } catch (RuntimeException e) {
            return Map.of();
        }
    }

    private JsonNode call(int cost, java.util.function.Function<org.springframework.web.util.UriBuilder, java.net.URI> uri) {
        if (!enabled()) throw new ProviderUnavailableException("YouTube not configured");
        java.net.URI target = uri.apply(UriComponentsBuilder.fromUriString(BASE_URL));
        String endpoint = target.getPath().substring(target.getPath().lastIndexOf('/') + 1);
        // Identical concurrent requests (e.g. many listeners pressing play on the same song) cost quota once.
        return inFlight.run(target.toString(), () -> execute(endpoint, cost, target), () -> {
            sharedToday.incrementAndGet();
            meters.counter("sargam.youtube.requests", "endpoint", endpoint, "outcome", "shared").increment();
        });
    }

    private JsonNode execute(String endpoint, int cost, java.net.URI target) {
        try {
            reserve(cost);
        } catch (ProviderUnavailableException e) {
            blockedToday.incrementAndGet();
            meters.counter("sargam.youtube.requests", "endpoint", endpoint, "outcome", "blocked").increment();
            throw e;
        }
        callsToday.computeIfAbsent(endpoint, k -> new AtomicLong()).incrementAndGet();
        meters.counter("sargam.youtube.quota.units", "endpoint", endpoint).increment(cost);
        java.net.URI withKey = UriComponentsBuilder.fromUri(target).queryParam("key", config.apiKey()).build(true).toUri();
        try {
            JsonNode body = http.get()
                    .uri(withKey)
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (req, res) -> {
                        int code = res.getStatusCode().value();
                        if (code == 403) unitsUsed.set(dailyBudget);
                        if (cost == SEARCH_COST && (code == 403 || code == 429)) searchBlockedDay = today();
                        throw new ProviderUnavailableException("YouTube HTTP " + code);
                    })
                    .body(JsonNode.class);
            meters.counter("sargam.youtube.requests", "endpoint", endpoint, "outcome", "ok").increment();
            return body;
        } catch (RuntimeException e) {
            errorsToday.incrementAndGet();
            meters.counter("sargam.youtube.requests", "endpoint", endpoint, "outcome", "error").increment();
            throw e;
        }
    }

    private void reserve(int cost) {
        LocalDate day = today();
        if (!day.equals(budgetDay)) {
            budgetDay = day;
            unitsUsed.set(0);
            callsToday.clear();
            sharedToday.set(0);
            blockedToday.set(0);
            errorsToday.set(0);
            warnedToday.set(false);
        }
        int used = unitsUsed.addAndGet(cost);
        if (used > dailyBudget) {
            throw new ProviderUnavailableException("YouTube daily quota budget exhausted");
        }
        if (used >= dailyBudget * 0.8 && warnedToday.compareAndSet(false, true)) {
            log.warn("youtube_quota_high used={} budget={}", used, dailyBudget);
        }
    }

    public record QuotaSnapshot(LocalDate day, int unitsUsed, int dailyBudget, int unitsRemaining, boolean searchAvailable,
                                Map<String, Long> callsByEndpoint, long sharedRequests, long blockedRequests, long errors) {
    }

    public QuotaSnapshot snapshot() {
        boolean current = today().equals(budgetDay);
        int used = current ? Math.min(unitsUsed.get(), dailyBudget) : 0;
        Map<String, Long> calls = new java.util.TreeMap<>();
        if (current) callsToday.forEach((k, v) -> calls.put(k, v.get()));
        return new QuotaSnapshot(today(), used, dailyBudget, dailyBudget - used, searchAvailable(), calls,
                current ? sharedToday.get() : 0, current ? blockedToday.get() : 0, current ? errorsToday.get() : 0);
    }

    public int unitsUsedToday() {
        return unitsUsed.get();
    }

    public boolean searchAvailable() {
        LocalDate day = today();
        return enabled() && !day.equals(searchBlockedDay)
                && (!day.equals(budgetDay) || unitsUsed.get() + SEARCH_COST <= dailyBudget);
    }

    private static LocalDate today() {
        // YouTube quotas reset at midnight Pacific time.
        return LocalDate.now(ZoneId.of("America/Los_Angeles"));
    }

    private static ProviderTrack toTrack(String videoId, JsonNode snippet, Long durationMs) {
        String rawTitle = HtmlUtils.htmlUnescape(snippet.path("title").asText());
        String channel = HtmlUtils.htmlUnescape(snippet.path("channelTitle").asText());
        String description = snippet.path("description").asText("");
        boolean artTrack = channel.endsWith(" - Topic") || description.startsWith(ART_TRACK_MARKER);
        ParsedTitle parsed = parseTitle(rawTitle, channel);
        JsonNode thumbs = snippet.path("thumbnails");
        String thumb = thumbs.path("maxres").path("url").asText(
                thumbs.path("high").path("url").asText(thumbs.path("medium").path("url").asText(null)));
        return new ProviderTrack(
                Provider.YOUTUBE,
                videoId,
                parsed.title(),
                parsed.artists(),
                parsed.album(),
                null,
                Text.year(snippet.path("publishedAt").asText(null)),
                thumb,
                durationMs,
                null,
                "https://music.youtube.com/watch?v=" + videoId,
                null,
                isOfficial(channel, rawTitle),
                rawTitle + " " + channel + (artTrack ? " " + artTrackAlbum(description) : ""),
                artTrack);
    }

    /** Album line of an auto-generated description (e.g. "Arijit Singh - Karaoke Sing Along"), used to spot variants. */
    static String artTrackAlbum(String description) {
        String[] blocks = description.split("\\n\\s*\\n");
        return blocks.length > 2 && !blocks[2].startsWith("℗") ? blocks[2].trim() : "";
    }

    /** Label credits from a YouTube Music track description ("Composer: …", "Lyricist: …", "Music Director: …"). */
    @Cacheable(cacheNames = CacheNames.CREDITS, key = "'yt:' + #videoId")
    public Credits credits(String videoId) {
        if (!VIDEO_ID.matcher(videoId).matches()) return Credits.empty();
        JsonNode json = call(LIST_COST, b -> b.path("/videos").queryParam("part", "snippet").queryParam("id", videoId).build());
        String description = json.path("items").path(0).path("snippet").path("description").asText("");
        if (!description.startsWith(ART_TRACK_MARKER)) return Credits.empty();
        java.util.Set<String> composers = new java.util.LinkedHashSet<>();
        java.util.Set<String> lyricists = new java.util.LinkedHashSet<>();
        java.util.Set<String> writers = new java.util.LinkedHashSet<>();
        for (String line : description.split("\n")) {
            int colon = line.indexOf(':');
            if (colon <= 0) continue;
            String roles = line.substring(0, colon).toLowerCase();
            String name = line.substring(colon + 1).trim();
            if (name.isEmpty() || name.length() > 80) continue;
            if (roles.contains("composer") || roles.contains("music director")) composers.add(name);
            if (roles.contains("lyricist")) lyricists.add(name);
            if (roles.contains("writer") || roles.contains("songwriter")) writers.add(name);
        }
        if (lyricists.isEmpty()) lyricists.addAll(writers);
        return composers.isEmpty() && lyricists.isEmpty()
                ? Credits.empty()
                : new Credits(List.copyOf(composers), List.copyOf(lyricists), "YouTube Music");
    }

    record ParsedTitle(String title, List<String> artists, String album) {
    }

    /** Best-effort parse of titles like "Kesariya - Full Song | Brahmastra | Arijit Singh". */
    static ParsedTitle parseTitle(String raw, String channel) {
        String topicArtist = channel.endsWith(" - Topic") ? channel.substring(0, channel.length() - 8).trim() : null;
        String album = Text.albumFromTitle(raw);
        String[] parts = raw.split("\\s*[|｜]\\s*");
        String title = TITLE_NOISE.matcher(parts[0]).replaceAll(" ");
        title = title.replaceAll("[(\\[][^)\\]]*[)\\]]", " ").replaceAll("\\s+", " ").trim();

        List<String> artists = new ArrayList<>();
        int dash = title.indexOf(" - ");
        if (dash > 0) {
            String left = title.substring(0, dash).trim();
            String right = title.substring(dash + 3).trim();
            if (topicArtist != null && Text.norm(left).equals(Text.norm(topicArtist))) {
                title = right;
            } else {
                title = left;
                if (!right.isBlank()) artists.addAll(Text.splitArtists(right));
            }
        }
        if (title.contains(":")) {
            String[] kv = title.split(":", 2);
            if (!kv[1].isBlank()) title = kv[1].trim();
        }
        if (album == null && parts.length > 1 && !TITLE_NOISE.matcher(parts[1]).find()) album = parts[1].trim();
        if (topicArtist != null) artists.addFirst(topicArtist);
        if (artists.isEmpty()) artists.add(channel);
        return new ParsedTitle(title.isBlank() ? raw : title, artists.stream().distinct().toList(), album);
    }

    static boolean isOfficial(String channel, String title) {
        String c = channel.toLowerCase();
        return c.endsWith(" - topic") || c.contains("vevo") || OFFICIAL_CHANNELS.contains(c)
                || title.toLowerCase().contains("official");
    }

    /** YouTube Music audio tracks: "Artist - Topic" channels or label-delivered uploads (static cover art). */
    public static boolean isArtTrack(ProviderTrack t) {
        return t.provider() == Provider.YOUTUBE && t.artTrack();
    }

    static Long parseDuration(String iso) {
        Matcher m = ISO_DURATION.matcher(iso == null ? "" : iso);
        if (!m.matches()) return null;
        long s = Duration.ofHours(m.group(1) == null ? 0 : Long.parseLong(m.group(1)))
                .plusMinutes(m.group(2) == null ? 0 : Long.parseLong(m.group(2)))
                .plusSeconds(m.group(3) == null ? 0 : Long.parseLong(m.group(3)))
                .toMillis();
        return s == 0 ? null : s;
    }
}
