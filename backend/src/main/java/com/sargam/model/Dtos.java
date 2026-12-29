package com.sargam.model;

import java.util.List;

public final class Dtos {

    private Dtos() {
    }

    public enum Status { OK, ERROR, TIMEOUT, DISABLED }

    public record ProviderStatus(String provider, Status status, int count, long tookMs) {
    }

    public record Facet(String value, int count) {
    }

    public record Facets(List<Facet> singers, List<Facet> movies, List<Facet> years, List<Facet> providers) {
    }

    public record SearchResponse(
            String query,
            int page,
            int size,
            int total,
            boolean hasMore,
            List<Song> results,
            Facets facets,
            List<ProviderStatus> providers) {
    }

    public record Suggestion(String type, String text, String subtitle, String imageUrl) {
    }

    public record Artist(String name, String imageUrl, Integer fans) {
    }

    public record Album(String id, String title, String artist, Integer year, String artworkUrl, Integer trackCount) {
    }

    public record Category(String slug, String title, String description, String color) {
    }

    public record FeedSection(String slug, String title, String layout, List<Song> songs) {
    }

    public record HomeFeed(
            List<Song> trending,
            List<Song> charts,
            List<FeedSection> sections,
            List<Artist> popularSingers,
            List<Album> recentAlbums,
            List<Category> categories,
            List<Category> decades) {
    }

    public record Credits(List<String> composers, List<String> lyricists, String source) {
        public static Credits empty() {
            return new Credits(List.of(), List.of(), null);
        }
    }

    public record SongDetails(Song song, List<Song> related, List<Song> albumTracks, List<Album> relatedAlbums,
                              Artist artist) {
    }

    public record ArtistProfile(Artist artist, List<Song> topSongs, List<Album> albums, List<Artist> similar) {
    }

    public record AlbumDetails(Album album, List<Song> tracks, String externalUrl) {
    }

    public record CategoryFeed(Category category, List<Song> songs) {
    }

    public record Resolved(String provider, String providerId, boolean artTrack) {
    }
}
