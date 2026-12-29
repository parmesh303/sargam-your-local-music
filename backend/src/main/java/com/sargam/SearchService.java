package com.sargam.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

import com.sargam.model.Dtos.ProviderStatus;
import com.sargam.model.Dtos.SearchResponse;
import com.sargam.model.Dtos.Status;
import com.sargam.model.Provider;
import com.sargam.model.ProviderTrack;
import com.sargam.model.Song;
import com.sargam.provider.MusicProvider;
import com.sargam.provider.MusicProvider.SearchQuery;
import org.springframework.stereotype.Service;

@Service
public class SearchService {

    private static final Map<Provider, Integer> LIMITS = Map.of(
            Provider.ITUNES, 50,
            Provider.SPOTIFY, 10,
            Provider.YOUTUBE, 15);

    private final List<MusicProvider> providers;
    private final FanOut fanOut;
    private final SongMerger merger;
    private final SingleFlight<MultiSearch> inFlight = new SingleFlight<>();

    public SearchService(List<MusicProvider> providers, FanOut fanOut, SongMerger merger) {
        this.providers = providers;
        this.fanOut = fanOut;
        this.merger = merger;
    }

    public record Filters(String singer, String movie, Integer year, String provider) {
        boolean matches(Song s) {
            if (singer != null && s.artists().stream().noneMatch(a -> Text.norm(a).contains(Text.norm(singer)))) return false;
            if (movie != null && (s.album() == null || !Text.norm(s.album()).equals(Text.norm(movie)))) return false;
            if (year != null && !year.equals(s.year())) return false;
            return provider == null || s.sources().stream().anyMatch(src -> src.provider().id().equals(provider));
        }
    }

    public SearchResponse search(String rawQuery, int page, int size, Filters filters) {
        String query = rawQuery.trim().replaceAll("\\s+", " ");
        Integer yearHint = query.matches("(19|20)\\d{2}") ? Integer.valueOf(query) : filters.year();
        // A bare year ("1994") is not a useful text query on its own.
        String text = query.matches("(19|20)\\d{2}") ? "bollywood hindi " + query : query;

        // YouTube search is quota-limited, so it is spent when a song is played (album-batched), not per search page.
        List<MusicProvider> targets = "youtube".equals(filters.provider()) ? providers
                : providers.stream().filter(p -> p.id() != Provider.YOUTUBE).toList();
        MultiSearch result = searchAll(text, yearHint, targets);
        List<Song> merged = merger.merge(result.lists(), text);
        List<Song> filtered = merged.stream().filter(filters::matches).toList();

        int from = Math.min(page * size, filtered.size());
        int to = Math.min(from + size, filtered.size());
        return new SearchResponse(query, page, size, filtered.size(), to < filtered.size(),
                filtered.subList(from, to), merger.facets(merged), result.statuses());
    }

    record MultiSearch(List<List<ProviderTrack>> lists, List<ProviderStatus> statuses) {
    }

    MultiSearch searchAll(String text, Integer year, List<MusicProvider> targets) {
        String key = text.toLowerCase() + "|" + year + "|" + targets.stream().map(p -> p.id().id()).toList();
        // Concurrent identical searches (e.g. a popular query) share one round of provider calls.
        return inFlight.run(key, () -> searchProviders(text, year, targets), () -> { });
    }

    private MultiSearch searchProviders(String text, Integer year, List<MusicProvider> targets) {
        Map<String, Supplier<List<ProviderTrack>>> tasks = new LinkedHashMap<>();
        List<ProviderStatus> statuses = new ArrayList<>();
        for (MusicProvider p : targets) {
            if (!p.enabled()) {
                statuses.add(new ProviderStatus(p.id().id(), Status.DISABLED, 0, 0));
                continue;
            }
            SearchQuery q = new SearchQuery(text, LIMITS.getOrDefault(p.id(), 20), year, year);
            tasks.put(p.id().id(), () -> p.search(q));
        }
        var outcomes = fanOut.run(tasks, List::size);
        List<List<ProviderTrack>> lists = new ArrayList<>();
        outcomes.forEach(o -> {
            statuses.add(o.status());
            if (o.ok()) lists.add(o.value());
        });
        return new MultiSearch(lists, statuses);
    }

    /** Search a subset of providers (used for cross-provider matching on detail pages). */
    public List<Song> searchMerged(String text, List<Provider> only) {
        List<MusicProvider> targets = providers.stream().filter(p -> only.contains(p.id())).toList();
        return merger.merge(searchAll(text, null, targets).lists(), text);
    }
}
