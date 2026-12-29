package com.sargam.service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import com.sargam.model.Dtos.Facet;
import com.sargam.model.Dtos.Facets;
import com.sargam.model.Provider;
import com.sargam.model.ProviderTrack;
import com.sargam.model.Song;
import com.sargam.model.Song.SongSource;
import com.sargam.provider.YouTubeProvider;
import org.springframework.stereotype.Component;

/** Normalizes, de-duplicates and ranks provider results into {@link Song}s. */
@Component
public class SongMerger {

    /** Metadata quality order: iTunes has the cleanest Bollywood metadata, YouTube the noisiest. */
    private static final List<Provider> METADATA_PRIORITY = List.of(Provider.ITUNES, Provider.SPOTIFY, Provider.YOUTUBE);
    /** Playback preference order shown to clients. */
    private static final List<Provider> PLAYBACK_PRIORITY = List.of(Provider.YOUTUBE, Provider.SPOTIFY, Provider.ITUNES);

    private static final class Group {
        final Map<Provider, ProviderTrack> byProvider = new EnumMap<>(Provider.class);
        final Set<String> artistKeys = new LinkedHashSet<>();
        final Set<String> albumKeys = new LinkedHashSet<>();
        final String titleKey;
        double rankScore;

        Group(ProviderTrack t) {
            this.titleKey = Text.titleKey(t.title());
            add(t, 0);
        }

        void add(ProviderTrack t, double rankBonus) {
            byProvider.putIfAbsent(t.provider(), t);
            artistKeys.addAll(Text.artistKeys(t.artists()));
            if (!Text.isBlank(t.album())) albumKeys.add(Text.norm(t.album()));
            rankScore += rankBonus;
        }
    }

    /**
     * @param lists one result list per provider, each in that provider's own relevance order
     * @param query user query for relevance scoring; {@code null} keeps provider ordering (feeds)
     */
    public List<Song> merge(List<List<ProviderTrack>> lists, String query) {
        List<Group> groups = new ArrayList<>();
        Map<String, List<Group>> byTitle = new HashMap<>();

        // Metadata-rich providers first so noisy YouTube titles attach to clean groups.
        List<List<ProviderTrack>> ordered = lists.stream()
                .filter(l -> l != null && !l.isEmpty())
                .sorted(Comparator.comparingInt(l -> METADATA_PRIORITY.indexOf(l.getFirst().provider())))
                .toList();

        for (List<ProviderTrack> list : ordered) {
            for (int i = 0; i < list.size(); i++) {
                ProviderTrack t = list.get(i);
                double rankBonus = 20.0 * (1.0 - (double) i / Math.max(list.size(), 1));
                Group match = findGroup(t, groups, byTitle);
                if (match != null) {
                    match.add(t, rankBonus);
                } else {
                    Group g = new Group(t);
                    g.rankScore = rankBonus;
                    groups.add(g);
                    byTitle.computeIfAbsent(g.titleKey, k -> new ArrayList<>()).add(g);
                }
            }
        }

        Set<String> queryTokens = query == null ? Set.of() : Text.tokens(query);
        String queryNorm = query == null ? "" : Text.norm(query);
        return groups.stream()
                .map(g -> toSong(g, queryTokens, queryNorm))
                .sorted(Comparator.comparingDouble(Song::score).reversed())
                .toList();
    }

    private static Group findGroup(ProviderTrack t, List<Group> groups, Map<String, List<Group>> byTitle) {
        String key = Text.titleKey(t.title());
        Set<String> artists = Text.artistKeys(t.artists());
        String album = Text.norm(t.album());

        for (Group g : byTitle.getOrDefault(key, List.of())) {
            if (key.isEmpty()) break;
            boolean artistOverlap = g.artistKeys.stream().anyMatch(artists::contains);
            boolean sameAlbum = !album.isEmpty() && g.albumKeys.contains(album);
            if (artistOverlap || sameAlbum) return g;
        }
        if (t.provider() != Provider.YOUTUBE) return null;

        // YouTube titles are free text: attach when the raw title mentions the song and one of its artists/movie.
        String raw = " " + Text.norm(t.rawText()) + " ";
        for (Group g : groups) {
            if (g.titleKey.length() < 3 || g.byProvider.containsKey(Provider.YOUTUBE)) continue;
            if (!raw.contains(" " + g.titleKey + " ")) continue;
            boolean mentionsArtist = g.artistKeys.stream().anyMatch(a -> raw.contains(" " + a + " "));
            boolean mentionsAlbum = g.albumKeys.stream().anyMatch(a -> a.length() > 2 && raw.contains(" " + a + " "));
            if (mentionsArtist || mentionsAlbum) return g;
        }
        return null;
    }

    private static Song toSong(Group g, Set<String> queryTokens, String queryNorm) {
        ProviderTrack meta = METADATA_PRIORITY.stream().map(g.byProvider::get).filter(Objects::nonNull).findFirst()
                .orElseThrow();
        ProviderTrack itunes = g.byProvider.get(Provider.ITUNES);

        List<SongSource> sources = PLAYBACK_PRIORITY.stream()
                .map(g.byProvider::get)
                .filter(Objects::nonNull)
                .map(t -> new SongSource(t.provider(), t.providerId(), t.externalUrl(), t.previewUrl(),
                        t.provider().playback(), t.official(), YouTubeProvider.isArtTrack(t)))
                .toList();

        Integer year = g.byProvider.values().stream().map(ProviderTrack::year).filter(Objects::nonNull)
                .min(Integer::compare).orElse(null);
        String artwork = METADATA_PRIORITY.stream().map(g.byProvider::get).filter(Objects::nonNull)
                .map(ProviderTrack::artworkUrl).filter(Objects::nonNull).findFirst().orElse(null);
        Long duration = g.byProvider.values().stream().map(ProviderTrack::durationMs).filter(Objects::nonNull)
                .findFirst().orElse(null);
        String genre = g.byProvider.values().stream().map(ProviderTrack::genre).filter(Objects::nonNull)
                .findFirst().orElse(null);

        double score = g.rankScore + 4.0 * (sources.size() - 1);
        ProviderTrack yt = g.byProvider.get(Provider.YOUTUBE);
        if (yt != null && YouTubeProvider.isArtTrack(yt)) score += 12;
        else if (yt != null && yt.official()) score += 8;
        if (!queryTokens.isEmpty()) score += relevance(meta, queryTokens, queryNorm);

        return new Song(meta.key(), meta.title(), meta.artists(), meta.album(),
                itunes != null ? itunes.albumId() : null, year, artwork, duration, genre, sources, score);
    }

    private static double relevance(ProviderTrack t, Set<String> queryTokens, String queryNorm) {
        String title = Text.norm(t.title());
        double score = 0;
        if (title.equals(queryNorm)) score += 60;
        else if (title.startsWith(queryNorm)) score += 40;
        else if (title.contains(queryNorm)) score += 25;

        Set<String> haystack = new LinkedHashSet<>(Text.tokens(t.title()));
        t.artists().forEach(a -> haystack.addAll(Text.tokens(a)));
        if (t.album() != null) haystack.addAll(Text.tokens(t.album()));
        long hits = queryTokens.stream().filter(haystack::contains).count();
        score += 30.0 * hits / queryTokens.size();

        String artistNorm = Text.norm(String.join(" ", t.artists()));
        if (!queryNorm.isEmpty() && artistNorm.contains(queryNorm)) score += 20;
        if (t.album() != null && Text.norm(t.album()).equals(queryNorm)) score += 20;
        return score;
    }

    public Facets facets(List<Song> songs) {
        return new Facets(
                top(songs.stream().flatMap(s -> s.artists().stream()).toList(), Function.identity(), 12),
                top(songs.stream().map(Song::album).filter(Objects::nonNull).toList(), Function.identity(), 12),
                top(songs.stream().map(Song::year).filter(Objects::nonNull).map(String::valueOf).toList(),
                        Function.identity(), 20),
                top(songs.stream().flatMap(s -> s.sources().stream()).map(src -> src.provider().id()).toList(),
                        Function.identity(), 5));
    }

    private static <T> List<Facet> top(List<T> values, Function<T, String> label, int limit) {
        return values.stream()
                .collect(Collectors.groupingBy(label, Collectors.counting()))
                .entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .limit(limit)
                .map(e -> new Facet(e.getKey(), e.getValue().intValue()))
                .toList();
    }
}
