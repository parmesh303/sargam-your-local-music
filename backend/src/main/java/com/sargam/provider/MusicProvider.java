package com.sargam.provider;

import java.util.List;
import java.util.Optional;

import com.sargam.model.Provider;
import com.sargam.model.ProviderTrack;

/** Adapter contract every song-catalogue provider implements. Implementations must be stateless and thread-safe. */
public interface MusicProvider {

    Provider id();

    boolean enabled();

    List<ProviderTrack> search(SearchQuery query);

    Optional<ProviderTrack> lookup(String providerId);

    /** @param yearFrom optional lower bound, applied natively when the provider supports it */
    record SearchQuery(String text, int limit, Integer yearFrom, Integer yearTo) {
        public static SearchQuery of(String text, int limit) {
            return new SearchQuery(text, limit, null, null);
        }
    }
}
