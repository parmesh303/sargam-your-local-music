package com.sargam.service;

import java.time.Year;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Supplier;

import com.sargam.config.CacheNames;
import com.sargam.model.Dtos.CategoryFeed;
import com.sargam.model.ProviderTrack;
import com.sargam.model.Song;
import com.sargam.provider.ItunesProvider;
import com.sargam.provider.MusicProvider.SearchQuery;
import com.sargam.provider.SpotifyProvider;
import com.sargam.provider.YouTubeProvider;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

/**
 * Category feeds built from curated seed queries. YouTube is only used for karaoke (lyrics need the video)
 * to protect its search quota; other songs play on YouTube via on-demand resolution.
 */
@Service
public class FeedService {

    private static final int FEED_SIZE = 40;
    public static final String KARAOKE = "karaoke";

    private final ItunesProvider itunes;
    private final SpotifyProvider spotify;
    private final YouTubeProvider youtube;
    private final FanOut fanOut;
    private final SongMerger merger;

    public FeedService(ItunesProvider itunes, SpotifyProvider spotify, YouTubeProvider youtube, FanOut fanOut,
                       SongMerger merger) {
        this.itunes = itunes;
        this.spotify = spotify;
        this.youtube = youtube;
        this.fanOut = fanOut;
        this.merger = merger;
    }

    @Cacheable(cacheNames = CacheNames.FEEDS, key = "'category:' + #slug", unless = "#result == null || #result.songs().isEmpty()")
    public Optional<CategoryFeed> category(String slug) {
        return build(slug, true);
    }

    /** Home page rows: same feeds but never spend YouTube search quota (karaoke videos resolve on play). */
    @Cacheable(cacheNames = CacheNames.FEEDS, key = "'home-section:' + #slug", unless = "#result == null || #result.songs().isEmpty()")
    public Optional<CategoryFeed> homeSection(String slug) {
        return build(slug, false);
    }

    private Optional<CategoryFeed> build(String slug, boolean allowYouTube) {
        return Categories.find(slug).map(def -> {
            int year = Year.now().getValue();
            boolean relative = def.seeds().stream().anyMatch(s -> s.contains("{year}"));
            Integer from = relative ? Integer.valueOf(year - 1) : def.yearFrom();
            Integer to = relative ? Integer.valueOf(year) : def.yearTo();
            List<String> seeds = def.seeds().stream().map(s -> s.replace("{year}", String.valueOf(year))).toList();

            Map<String, Supplier<List<ProviderTrack>>> tasks = new LinkedHashMap<>();
            // One iTunes call per feed keeps us inside Apple's ~20 calls/minute limit.
            tasks.put("itunes", () -> itunes.search(SearchQuery.of(seeds.getFirst(), FEED_SIZE)));
            if (spotify.enabled()) {
                for (int i = 0; i < seeds.size(); i++) {
                    String seed = relative ? seeds.get(i).replace(String.valueOf(year), "").trim() : seeds.get(i);
                    tasks.put("spotify-" + i, () -> spotify.search(new SearchQuery(seed, 10, from, to)));
                }
            }
            boolean karaoke = KARAOKE.equals(slug);
            if (karaoke && allowYouTube && youtube.enabled()) {
                tasks.put("youtube", () -> youtube.search(SearchQuery.of(seeds.getLast(), 25)));
            }

            List<List<ProviderTrack>> lists = new ArrayList<>();
            for (var outcome : fanOut.run(tasks, List::size)) {
                if (!outcome.ok()) continue;
                List<ProviderTrack> list = outcome.value();
                // iTunes dates reflect re-releases for old songs, so only trust them for recent feeds.
                if (relative && outcome.name().equals("itunes")) {
                    list = list.stream().filter(t -> t.year() != null && t.year() >= from).toList();
                }
                lists.add(list);
            }
            List<Song> songs = merger.merge(lists, null).stream().limit(FEED_SIZE).toList();
            if (karaoke) songs = asKaraoke(songs);
            return new CategoryFeed(def.toDto(), songs);
        });
    }

    /** Lyric videos first; the "Karaoke" genre tells the player to show the video instead of artwork. */
    private static List<Song> asKaraoke(List<Song> songs) {
        return songs.stream()
                .sorted(java.util.Comparator.comparing((Song s) -> s.sources().stream()
                        .noneMatch(src -> src.provider() == com.sargam.model.Provider.YOUTUBE)))
                .map(s -> new Song(s.id(), s.title(), s.artists(), s.album(), s.albumId(), s.year(), s.artworkUrl(),
                        s.durationMs(), "Karaoke", s.sources(), s.score()))
                .toList();
    }
}
