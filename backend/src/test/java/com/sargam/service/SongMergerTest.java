package com.sargam.service;

import java.util.List;

import com.sargam.model.Provider;
import com.sargam.model.ProviderTrack;
import com.sargam.model.Song;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class SongMergerTest {

    private final SongMerger merger = new SongMerger();

    private static ProviderTrack track(Provider p, String id, String title, List<String> artists, String album,
                                       boolean official, String raw) {
        return new ProviderTrack(p, id, title, artists, album, p == Provider.ITUNES ? "99" : null, 2013, null,
                null, null, null, null, official, raw, false);
    }

    @Test
    void mergesSameSongAcrossProvidersAndKeepsITunesMetadata() {
        var itunes = track(Provider.ITUNES, "1", "Tum Hi Ho", List.of("Mithoon", "Arijit Singh"), "Aashiqui 2", true,
                "Tum Hi Ho Mithoon & Arijit Singh Aashiqui 2");
        var spotify = track(Provider.SPOTIFY, "abc", "Tum Hi Ho", List.of("Arijit Singh"), "Aashiqui 2", true,
                "Tum Hi Ho Arijit Singh Aashiqui 2");
        var youtube = track(Provider.YOUTUBE, "Umqb9KENgmk", "Tum Hi Ho Full Video Song",
                List.of("T-Series"), "Aashiqui 2", true,
                "Tum Hi Ho Aashiqui 2 Full Video Song HD | Aditya Roy Kapur, Shraddha Kapoor | Arijit Singh T-Series");
        var other = track(Provider.ITUNES, "2", "Sunn Raha Hai", List.of("Ankit Tiwari"), "Aashiqui 2", true,
                "Sunn Raha Hai");

        List<Song> songs = merger.merge(List.of(List.of(youtube), List.of(itunes, other), List.of(spotify)), "tum hi ho");

        assertThat(songs).hasSize(2);
        Song first = songs.getFirst();
        assertThat(first.id()).isEqualTo("itunes:1");
        assertThat(first.albumId()).isEqualTo("99");
        assertThat(first.sources()).extracting(Song.SongSource::provider)
                .containsExactly(Provider.YOUTUBE, Provider.SPOTIFY, Provider.ITUNES);
    }

    @Test
    void keepsDifferentSongsWithSameTitleApart() {
        var a = track(Provider.ITUNES, "1", "Tum Hi Ho", List.of("Arijit Singh"), "Aashiqui 2", true, "a");
        var b = track(Provider.SPOTIFY, "x", "Tum Hi Ho", List.of("Someone Else"), "Other Album", true, "b");

        assertThat(merger.merge(List.of(List.of(a), List.of(b)), null)).hasSize(2);
    }

    @Test
    void titleKeyIgnoresDecorations() {
        assertThat(Text.titleKey("Kesariya (From \"Brahmastra\")")).isEqualTo("kesariya");
        assertThat(Text.albumFromTitle("Kesariya (From \"Brahmastra\")")).isEqualTo("Brahmastra");
        assertThat(Text.cleanTitle("Kesariya (From \"Brahmastra\")")).isEqualTo("Kesariya");
    }
}
