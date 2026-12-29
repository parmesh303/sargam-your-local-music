package com.sargam.model;

import java.util.Arrays;
import java.util.Optional;

import com.fasterxml.jackson.annotation.JsonValue;

public enum Provider {
    YOUTUBE("youtube", "YouTube", Playback.EMBED_FULL),
    SPOTIFY("spotify", "Spotify", Playback.EMBED),
    ITUNES("itunes", "Apple Music", Playback.PREVIEW);

    /** How our player may use a provider: full embedded video, provider-controlled embed, or a 30s preview. */
    public enum Playback { EMBED_FULL, EMBED, PREVIEW }

    private final String id;
    private final String label;
    private final Playback playback;

    Provider(String id, String label, Playback playback) {
        this.id = id;
        this.label = label;
        this.playback = playback;
    }

    @JsonValue
    public String id() {
        return id;
    }

    public String label() {
        return label;
    }

    public Playback playback() {
        return playback;
    }

    public static Optional<Provider> fromId(String id) {
        return Arrays.stream(values()).filter(p -> p.id.equalsIgnoreCase(id)).findFirst();
    }
}
