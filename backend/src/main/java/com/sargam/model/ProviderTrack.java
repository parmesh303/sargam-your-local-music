package com.sargam.model;

import java.util.List;

/** A single result as returned by one provider, already normalized into our shape. */
public record ProviderTrack(
        Provider provider,
        String providerId,
        String title,
        List<String> artists,
        String album,
        String albumId,
        Integer year,
        String artworkUrl,
        Long durationMs,
        String previewUrl,
        String externalUrl,
        String genre,
        boolean official,
        /** Raw provider text (e.g. full YouTube title) used for fuzzy matching. */
        String rawText,
        /** YouTube Music audio track (static cover art) rather than a music video. */
        boolean artTrack) {

    public String key() {
        return provider.id() + ":" + providerId;
    }

    public String primaryArtist() {
        return artists == null || artists.isEmpty() ? "" : artists.getFirst();
    }
}
