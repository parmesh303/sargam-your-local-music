package com.sargam.service;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;

import com.sargam.config.CacheNames;
import com.sargam.model.Dtos.Credits;
import com.sargam.model.Dtos.Resolved;
import com.sargam.model.Dtos.SongDetails;
import com.sargam.model.Provider;
import com.sargam.model.Song;
import com.sargam.provider.MusicBrainzClient;
import com.sargam.provider.WikipediaClient;
import com.sargam.provider.YouTubeProvider;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

/**
 * Music director / lyricist credits, merged from (in order of trust):
 * YouTube Music label metadata, Wikipedia infoboxes and MusicBrainz.
 */
@Service
public class CreditsService {

    private final CatalogService catalog;
    private final YouTubeProvider youtube;
    private final WikipediaClient wikipedia;
    private final MusicBrainzClient musicBrainz;
    private final FanOut fanOut;
    private final CacheManager cacheManager;

    public CreditsService(CatalogService catalog, YouTubeProvider youtube, WikipediaClient wikipedia,
                          MusicBrainzClient musicBrainz, FanOut fanOut, CacheManager cacheManager) {
        this.catalog = catalog;
        this.youtube = youtube;
        this.wikipedia = wikipedia;
        this.musicBrainz = musicBrainz;
        this.fanOut = fanOut;
        this.cacheManager = cacheManager;
    }

    @Cacheable(cacheNames = CacheNames.CREDITS, key = "'song:' + #songId",
            unless = "#result.composers().isEmpty() && #result.lyricists().isEmpty()")
    public Credits credits(String songId) {
        Optional<SongDetails> details = catalog.song(songId);
        if (details.isEmpty()) return Credits.empty();
        Song song = details.get().song();
        String primary = song.artists().isEmpty() ? "" : song.artists().getFirst();

        var ytF = knownArtTrack(song)
                .map(id -> fanOut.async("youtube-credits", () -> youtube.credits(id), Credits.empty()))
                .orElse(java.util.concurrent.CompletableFuture.completedFuture(Credits.empty()));
        var wikiF = fanOut.async("wikipedia-credits",
                () -> wikipedia.credits(song.title(), primary, song.album()), new WikipediaClient.WikiCredits(List.of(), List.of()));
        var mbF = fanOut.async("musicbrainz", () -> musicBrainz.credits(song.title(), primary), Credits.empty());

        Credits yt = ytF.join();
        WikipediaClient.WikiCredits wiki = wikiF.join();
        Credits mb = mbF.join();

        List<String> sources = new ArrayList<>();
        List<String> composers = pick(sources, "YouTube Music", yt.composers(), "Wikipedia", wiki.composers(), "MusicBrainz", mb.composers());
        List<String> lyricists = pick(sources, "YouTube Music", yt.lyricists(), "Wikipedia", wiki.lyricists(), "MusicBrainz", mb.lyricists());
        return composers.isEmpty() && lyricists.isEmpty()
                ? Credits.empty()
                : new Credits(composers, lyricists, String.join(", ", new LinkedHashSet<>(sources)));
    }

    private static List<String> pick(List<String> sources, String n1, List<String> a, String n2, List<String> b,
                                     String n3, List<String> c) {
        if (!a.isEmpty()) { sources.add(n1); return a; }
        if (!b.isEmpty()) { sources.add(n2); return b; }
        if (!c.isEmpty()) { sources.add(n3); return c; }
        return List.of();
    }

    /** A YouTube Music track we already know about, without spending search quota. */
    private Optional<String> knownArtTrack(Song song) {
        Optional<String> fromSources = song.sources().stream()
                .filter(s -> s.provider() == Provider.YOUTUBE && s.artTrack())
                .map(Song.SongSource::providerId)
                .findFirst();
        if (fromSources.isPresent()) return fromSources;
        Cache resolved = cacheManager.getCache(CacheNames.RESOLVE);
        if (resolved == null) return Optional.empty();
        // Same key the player uses when it resolves a song (title | first two artists).
        String key = song.title().toLowerCase() + "|" + String.join(", ", song.artists().stream().limit(2).toList()).toLowerCase();
        Resolved r = resolved.get(key, Resolved.class);
        return r != null && r.artTrack() ? Optional.of(r.providerId()) : Optional.empty();
    }
}
