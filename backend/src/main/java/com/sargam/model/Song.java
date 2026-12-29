package com.sargam.model;

import java.util.List;

/** A song merged across providers; {@code id} is the key of its best metadata source, e.g. {@code itunes:1073359419}. */
public record Song(
        String id,
        String title,
        List<String> artists,
        String album,
        String albumId,
        Integer year,
        String artworkUrl,
        Long durationMs,
        String genre,
        List<SongSource> sources,
        double score) {

    public record SongSource(
            Provider provider,
            String providerId,
            String externalUrl,
            String previewUrl,
            Provider.Playback playback,
            boolean official,
            /** True for YouTube Music audio tracks ("Artist - Topic"), false for regular videos. */
            boolean artTrack) {
    }
}
