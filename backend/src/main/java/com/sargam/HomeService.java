package com.sargam.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.function.Function;
import java.util.stream.Collectors;

import com.sargam.config.CacheNames;
import com.sargam.model.Dtos.Album;
import com.sargam.model.Dtos.Artist;
import com.sargam.model.Dtos.CategoryFeed;
import com.sargam.model.Dtos.FeedSection;
import com.sargam.model.Dtos.HomeFeed;
import com.sargam.model.ProviderTrack;
import com.sargam.model.Song;
import com.sargam.provider.AppleChartsClient;
import com.sargam.provider.DeezerClient;
import com.sargam.provider.ItunesProvider;
import com.sargam.provider.YouTubeProvider;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

@Service
public class HomeService {

    private static final java.util.Set<String> HINDI_GENRES = java.util.Set.of(
            "Bollywood", "Indian Pop", "Indie Pop", "Devotional & Spiritual", "Ghazals", "Sufi");

    private final FeedService feeds;
    private final AppleChartsClient charts;
    private final ItunesProvider itunes;
    private final YouTubeProvider youtube;
    private final DeezerClient deezer;
    private final FanOut fanOut;
    private final SongMerger merger;

    public HomeService(FeedService feeds, AppleChartsClient charts, ItunesProvider itunes, YouTubeProvider youtube,
                       DeezerClient deezer, FanOut fanOut, SongMerger merger) {
        this.feeds = feeds;
        this.charts = charts;
        this.itunes = itunes;
        this.youtube = youtube;
        this.deezer = deezer;
        this.fanOut = fanOut;
        this.merger = merger;
    }

    @Cacheable(cacheNames = CacheNames.FEEDS, key = "'home'", unless = "#result.charts().isEmpty() || #result.sections().size() < 3")
    public HomeFeed home() {
        var chartSongs = fanOut.async("apple-charts", this::chartSongs, List.<Song>of());
        var ytTrending = youtube.enabled()
                ? fanOut.async("youtube-trending", () -> merger.merge(List.of(youtube.trending(20)), null), List.<Song>of())
                : CompletableFuture.completedFuture(List.<Song>of());
        var albums = fanOut.async("apple-albums", () -> charts.recentPopularAlbums(12), List.<Album>of());
        var singers = fanOut.async("deezer-singers", this::popularSingers, List.<Artist>of());
        List<CompletableFuture<Optional<CategoryFeed>>> sections = Categories.HOME_SECTIONS.stream()
                .map(slug -> fanOut.async("feed-" + slug, () -> feeds.homeSection(slug), Optional.<CategoryFeed>empty()))
                .toList();

        List<Song> chart = chartSongs.join();
        List<FeedSection> feedSections = new ArrayList<>();
        List<Song> videos = ytTrending.join();
        if (!videos.isEmpty()) feedSections.add(new FeedSection("youtube-trending", "Trending Music Videos", "row", videos));
        sections.forEach(f -> f.join().ifPresent(feed -> feedSections.add(
                new FeedSection(feed.category().slug(), feed.category().title(), "row", feed.songs().stream().limit(12).toList()))));

        List<Categories.Definition> defs = Categories.ALL;
        // The India chart mixes Tamil, Punjabi and English hits; "Trending Hindi" keeps Hindi-leaning genres.
        List<Song> hindi = chart.stream().filter(s -> s.genre() != null && HINDI_GENRES.contains(s.genre())).toList();
        return new HomeFeed(
                (hindi.size() >= 5 ? hindi : chart).stream().limit(10).toList(),
                chart,
                feedSections,
                singers.join(),
                albums.join(),
                defs.stream().filter(d -> !d.decade()).map(Categories.Definition::toDto).toList(),
                defs.stream().filter(Categories.Definition::decade).map(Categories.Definition::toDto).toList());
    }

    /** Apple Music India most-played chart, enriched with full iTunes metadata via one batch lookup. */
    private List<Song> chartSongs() {
        List<String> ids = charts.topSongIds(50);
        Map<String, ProviderTrack> byId = itunes.lookupMany(ids).stream()
                .collect(Collectors.toMap(ProviderTrack::providerId, Function.identity(), (a, b) -> a));
        List<ProviderTrack> ordered = ids.stream().map(byId::get).filter(t -> t != null).toList();
        return merger.merge(List.of(ordered), null);
    }

    private List<Artist> popularSingers() {
        return Categories.POPULAR_SINGERS.stream()
                .map(name -> fanOut.async("deezer-artist", () -> deezer.artist(name)
                        .map(d -> new Artist(name, d.artist().imageUrl(), d.artist().fans()))
                        .orElse(new Artist(name, null, null)), new Artist(name, null, null)))
                .toList()
                .stream()
                .map(CompletableFuture::join)
                .toList();
    }
}
