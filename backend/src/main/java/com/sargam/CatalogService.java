package com.sargam.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.regex.Pattern;

import com.sargam.config.CacheNames;
import com.sargam.model.Dtos.Album;
import com.sargam.model.Dtos.AlbumDetails;
import com.sargam.model.Dtos.Artist;
import com.sargam.model.Dtos.ArtistProfile;
import com.sargam.model.Dtos.Credits;
import com.sargam.model.Dtos.Resolved;
import com.sargam.model.Dtos.SongDetails;
import com.sargam.model.Dtos.Suggestion;
import com.sargam.model.Provider;
import com.sargam.model.ProviderTrack;
import com.sargam.model.Song;
import com.sargam.provider.DeezerClient;
import com.sargam.provider.ItunesProvider;
import com.sargam.provider.MusicProvider;
import com.sargam.provider.MusicProvider.SearchQuery;
import com.sargam.provider.ProviderUnavailableException;
import com.sargam.provider.YouTubeProvider;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

/** Song, artist and album pages, assembled live from providers. */
@Service
public class CatalogService {

    public static final Pattern SONG_ID = Pattern.compile("(itunes|spotify|youtube):[A-Za-z0-9_-]{1,40}");
    private static final Pattern VARIANT = Pattern.compile(
            "\\b(remix|lofi|lo-fi|slowed|reverb|cover|version|unplugged|karaoke|instrumental|mashup|reprise|8d|sped up|"
                    + "tamil|telugu|kannada|malayalam|bengali|marathi|punjabi|gujarati)\\b");

    private final Map<Provider, MusicProvider> providers = new LinkedHashMap<>();
    private final ItunesProvider itunes;
    private final YouTubeProvider youtube;
    private final DeezerClient deezer;
    private final SearchService search;
    private final SongMerger merger;
    private final FanOut fanOut;
    private final ResolveStore resolveStore;
    private final java.util.Set<String> searchedAlbums = java.util.concurrent.ConcurrentHashMap.newKeySet();
    private final SingleFlight<Optional<Resolved>> resolveFlight = new SingleFlight<>();
    private final SingleFlight<Boolean> albumFlight = new SingleFlight<>();
    private final MeterRegistry meters;

    public CatalogService(List<MusicProvider> all, ItunesProvider itunes, YouTubeProvider youtube, DeezerClient deezer,
                          SearchService search, SongMerger merger, FanOut fanOut, ResolveStore resolveStore,
                          MeterRegistry meters) {
        all.forEach(p -> providers.put(p.id(), p));
        this.itunes = itunes;
        this.youtube = youtube;
        this.deezer = deezer;
        this.search = search;
        this.merger = merger;
        this.fanOut = fanOut;
        this.resolveStore = resolveStore;
        this.meters = meters;
    }

    private Optional<ProviderTrack> lookup(String songId) {
        if (!SONG_ID.matcher(songId).matches()) return Optional.empty();
        String[] parts = songId.split(":", 2);
        MusicProvider p = Provider.fromId(parts[0]).map(providers::get).orElse(null);
        if (p == null || !p.enabled()) return Optional.empty();
        return fanOut.call("lookup-" + parts[0], () -> p.lookup(parts[1]), Optional.empty());
    }

    @Cacheable(cacheNames = CacheNames.SONG, key = "'details:' + #songId", unless = "#result == null")
    public Optional<SongDetails> song(String songId) {
        return lookup(songId).map(base -> {
            String artist = base.primaryArtist();

            // Find the same song on other catalogue providers (YouTube is resolved lazily to save quota).
            List<Provider> others = providers.values().stream()
                    .filter(p -> p.enabled() && p.id() != base.provider() && p.id() != Provider.YOUTUBE)
                    .map(MusicProvider::id).toList();
            var matchesF = fanOut.async("match", () -> search.searchAll(base.title() + " " + artist, null,
                    others.stream().map(providers::get).toList()).lists(), List.<List<ProviderTrack>>of());
            var relatedF = fanOut.async("related", () -> itunes.artistSongs(artist, 30), List.<ProviderTrack>of());
            var artistF = fanOut.async("artist", () -> deezer.artist(artist)
                    .map(DeezerClient.DeezerArtist::artist).orElse(new Artist(artist, null, null)), new Artist(artist, null, null));

            List<List<ProviderTrack>> lists = new ArrayList<>();
            lists.add(List.of(base));
            lists.addAll(matchesF.join());
            Song song = merger.merge(lists, null).stream()
                    .filter(s -> s.sources().stream().anyMatch(src -> src.provider() == base.provider()
                            && src.providerId().equals(base.providerId())))
                    .findFirst().orElseThrow();

            CompletableFuture<List<Song>> albumF = song.albumId() == null
                    ? CompletableFuture.completedFuture(List.of())
                    : fanOut.async("album", () -> itunes.album(song.albumId())
                    .map(a -> merger.merge(List.of(a.tracks()), null)).orElse(List.of()), List.of());

            List<ProviderTrack> relatedTracks = relatedF.join();
            String ownTitle = Text.titleKey(song.title());
            List<Song> related = merger.merge(List.of(relatedTracks), null).stream()
                    .filter(s -> !Text.titleKey(s.title()).equals(ownTitle))
                    .limit(12).toList();

            return new SongDetails(song, related, albumF.join(), albumsFrom(relatedTracks, song.albumId()), artistF.join());
        });
    }

    public ArtistProfile artist(String name) {
        var deezerF = fanOut.async("deezer-artist", () -> deezer.artist(name), Optional.<DeezerClient.DeezerArtist>empty());
        var songsF = fanOut.async("artist-songs", () -> itunes.artistSongs(name, 50), List.<ProviderTrack>of());
        var albumsF = fanOut.async("artist-albums", () -> itunes.artistAlbums(name, 24), List.<Album>of());

        Optional<DeezerClient.DeezerArtist> d = deezerF.join();
        var similarF = d.map(a -> fanOut.async("deezer-related", () -> deezer.related(a.id()), List.<Artist>of()))
                .orElse(CompletableFuture.completedFuture(List.of()));
        Artist artist = d.map(a -> new Artist(a.artist().name(), a.artist().imageUrl(), a.artist().fans()))
                .orElse(new Artist(name, null, null));
        return new ArtistProfile(artist, merger.merge(List.of(songsF.join()), null).stream().limit(30).toList(),
                albumsF.join(), similarF.join());
    }

    public Optional<AlbumDetails> album(String albumId) {
        return fanOut.call("album", () -> itunes.album(albumId), Optional.<ItunesProvider.AlbumWithTracks>empty())
                .map(a -> new AlbumDetails(a.album(), merger.merge(List.of(a.tracks()), null), a.externalUrl()));
    }

    /**
     * Finds what to play on YouTube for a song: the artist's YouTube Music audio track first,
     * then a YouTube Music track found by general search, and only then a regular video.
     */
    @Cacheable(cacheNames = CacheNames.RESOLVE, key = "#title.toLowerCase() + '|' + #artist.toLowerCase()")
    public Optional<Resolved> resolveYouTube(String title, String artist, String album) {
        if (!youtube.enabled()) return Optional.empty();
        String storeKey = title.toLowerCase() + "|" + artist.toLowerCase();
        try {
            return resolveFlight.run(storeKey, () -> doResolve(title, artist, album, storeKey),
                    () -> countResolve("shared"));
        } catch (ProviderUnavailableException e) {
            countResolve("unavailable");
            throw e;
        }
    }

    private Optional<Resolved> doResolve(String title, String artist, String album, String storeKey) {
        Optional<Resolved> known = resolveStore.get(storeKey);
        if (known.isPresent()) {
            countResolve("stored");
            return known;
        }

        String trackKey = fold(Text.titleKey(title));
        String albumKey = album == null || album.isBlank() ? null : fold(Text.titleKey(album));
        if (albumKey != null && albumKey.startsWith(trackKey)) albumKey = null; // singles: the album search is the song search
        if (albumKey != null) {
            Optional<Resolved> fromAlbum = resolveStore.get("album:" + albumKey + "|" + trackKey);
            if (fromAlbum.isPresent()) {
                resolveStore.put(storeKey, fromAlbum.get());
                countResolve("album-index");
                return fromAlbum;
            }
        }

        // Throwing (instead of returning empty) keeps a quota outage from being cached as "no such song".
        if (!youtube.searchAvailable()) throw new ProviderUnavailableException("YouTube search quota exhausted");
        if (albumKey != null && !searchedAlbums.contains(albumKey)) {
            String key = albumKey;
            // Songs of the same movie played together wait for one shared album search.
            albumFlight.run(key, () -> {
                if (searchedAlbums.contains(key)) return Boolean.TRUE;
                indexAlbum(album, key, Text.splitArtists(artist).stream().findFirst().orElse(artist));
                if (youtube.searchAvailable()) searchedAlbums.add(key);
                return Boolean.TRUE;
            }, () -> { });
            Optional<Resolved> fromAlbum = resolveStore.get("album:" + albumKey + "|" + trackKey);
            if (fromAlbum.isPresent()) {
                resolveStore.put(storeKey, fromAlbum.get());
                countResolve("album-search");
                return fromAlbum;
            }
        }
        if (!youtube.searchAvailable()) throw new ProviderUnavailableException("YouTube search quota exhausted");
        Optional<Resolved> found = findOnYouTube(title, artist);
        if (found.isEmpty() && !youtube.searchAvailable()) throw new ProviderUnavailableException("YouTube search quota exhausted");
        found.ifPresent(r -> resolveStore.put(storeKey, r));
        countResolve(found.isPresent() ? "song-search" : "not-found");
        return found;
    }

    private void countResolve(String outcome) {
        meters.counter("sargam.youtube.resolve", "outcome", outcome).increment();
    }

    /** One search lists a movie/album's YouTube Music tracks, so every song on it resolves for the price of one. */
    private void indexAlbum(String album, String albumKey, String primaryArtist) {
        List<ProviderTrack> results = fanOut.call("youtube-album", () -> youtube.search(
                SearchQuery.of(album + " " + primaryArtist + " " + YouTubeProvider.ART_TRACK_MARKER, 50)), List.of());
        String albumNorm = fold(Text.norm(album));
        for (ProviderTrack t : results) {
            if (!YouTubeProvider.isArtTrack(t) || isVariant(t.rawText(), "")) continue;
            if (!fold(Text.norm(t.rawText())).contains(albumNorm)) continue;
            resolveStore.putIfAbsent("album:" + albumKey + "|" + fold(Text.titleKey(t.title())),
                    new Resolved(Provider.YOUTUBE.id(), t.providerId(), true));
        }
    }

    private Optional<Resolved> findOnYouTube(String title, String artist) {
        String wanted = title.toLowerCase();
        String key = fold(Text.titleKey(title));
        java.util.function.Predicate<ProviderTrack> sameSong = t -> !isVariant(t.rawText(), wanted)
                && (fold(Text.titleKey(t.title())).equals(key) || fold(Text.norm(t.rawText())).contains(key));
        // Exact title match for YouTube Music tracks ("Kesariya" must not match "Kesariya Rangu").
        java.util.function.Predicate<ProviderTrack> exactSong = t -> !isVariant(t.rawText(), wanted)
                && fold(Text.titleKey(t.title())).equals(key);

        List<String> artists = Text.splitArtists(artist).stream().limit(1).toList();
        String primary = artists.isEmpty() ? artist : artists.getFirst();
        String artistNorm = Text.norm(primary);
        java.util.function.Predicate<ProviderTrack> creditedArtTrack = t -> YouTubeProvider.isArtTrack(t)
                && Text.norm(t.rawText() + " " + String.join(" ", t.artists())).contains(artistNorm);

        // 1) One general search usually finds the label-delivered YouTube Music track (cheapest path).
        List<ProviderTrack> results = fanOut.call("youtube-resolve",
                () -> youtube.search(SearchQuery.of(title + " " + primary + " " + YouTubeProvider.ART_TRACK_MARKER, 10)), List.of());
        Optional<ProviderTrack> artTrack = results.stream().filter(exactSong.and(creditedArtTrack)).findFirst();
        if (artTrack.isPresent()) return Optional.of(new Resolved(Provider.YOUTUBE.id(), artTrack.get().providerId(), true));

        // 2) Otherwise look inside the artist's "Artist - Topic" channel (the YouTube Music catalogue).
        for (String a : artists) {
            Optional<String> channel = fanOut.call("youtube-topic-channel", () -> youtube.topicChannelId(a), Optional.empty());
            if (channel.isEmpty()) continue;
            Optional<ProviderTrack> hit = fanOut.call("youtube-topic-search",
                            () -> youtube.searchChannel(channel.get(), title, 10), List.<ProviderTrack>of())
                    .stream().filter(exactSong).findFirst();
            if (hit.isPresent()) return Optional.of(new Resolved(Provider.YOUTUBE.id(), hit.get().providerId(), true));
        }

        // 3) Fall back to the best matching upload from the general search: art tracks, then official videos.
        java.util.Comparator<ProviderTrack> rank = java.util.Comparator
                .comparing((ProviderTrack t) -> !creditedArtTrack.test(t))
                .thenComparing(t -> !t.official());
        return results.stream()
                .filter(sameSong)
                .sorted(rank)
                .findFirst()
                .map(t -> new Resolved(Provider.YOUTUBE.id(), t.providerId(), creditedArtTrack.test(t)));
    }

    /** Remixes, covers, lofi edits and other "(…)" tags that aren't "(From …)" / "(feat. …)". */
    private static boolean isVariant(String raw, String wanted) {
        String lower = raw.toLowerCase();
        if (VARIANT.matcher(lower).results().anyMatch(m -> !wanted.contains(m.group()))) return true;
        var brackets = java.util.regex.Pattern.compile("[(\\[]([^)\\]]*)[)\\]]").matcher(lower);
        while (brackets.find()) {
            String tag = brackets.group(1).trim();
            if (!tag.matches("(from|feat|ft|with|featuring|original|ost)\\b.*") && !tag.contains("soundtrack")
                    && !wanted.contains(tag)) return true;
        }
        return false;
    }

    private static String fold(String s) {
        return Text.fold(s);
    }

    public List<Suggestion> suggest(String query) {
        MusicProvider spotify = providers.get(Provider.SPOTIFY);
        SearchQuery q = SearchQuery.of(query, 10);
        var songsF = fanOut.async("suggest-songs", () -> spotify != null && spotify.enabled()
                ? spotify.search(q) : itunes.quickSearch(q), List.<ProviderTrack>of());
        var artistsF = fanOut.async("suggest-artists", () -> deezer.suggestArtists(query), List.<Suggestion>of());

        List<ProviderTrack> tracks = songsF.join();
        Map<String, Suggestion> songs = new LinkedHashMap<>();
        Map<String, Suggestion> albums = new LinkedHashMap<>();
        for (ProviderTrack t : tracks) {
            songs.putIfAbsent(Text.titleKey(t.title()) + "|" + Text.norm(t.primaryArtist()),
                    new Suggestion("song", t.title(), String.join(", ", t.artists()), t.artworkUrl()));
            if (t.album() != null) {
                albums.putIfAbsent(Text.norm(t.album()), new Suggestion("album", t.album(), "Movie / Album", t.artworkUrl()));
            }
        }
        List<Suggestion> out = new ArrayList<>(songs.values().stream().limit(5).toList());
        out.addAll(artistsF.join());
        out.addAll(albums.values().stream().limit(2).toList());
        return out;
    }

    private static List<Album> albumsFrom(List<ProviderTrack> tracks, String excludeId) {
        Map<String, Album> albums = new LinkedHashMap<>();
        for (ProviderTrack t : tracks) {
            if (t.albumId() == null || Objects.equals(t.albumId(), excludeId)) continue;
            albums.putIfAbsent(t.albumId(), new Album(t.albumId(), t.album(), t.primaryArtist(), t.year(), t.artworkUrl(), null));
        }
        return albums.values().stream().limit(8).toList();
    }
}
