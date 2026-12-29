package com.sargam.config;

public final class CacheNames {
    public static final String SEARCH = "search";
    /** YouTube search results live longer than other searches because each one costs 100 quota units. */
    public static final String YT_SEARCH = "ytSearch";
    public static final String SUGGEST = "suggest";
    public static final String FEEDS = "feeds";
    public static final String CHARTS = "charts";
    public static final String SONG = "song";
    public static final String ARTIST = "artist";
    public static final String ARTIST_IMAGE = "artistImage";
    public static final String ALBUM = "album";
    public static final String RESOLVE = "resolve";
    public static final String LOOKUP = "lookup";
    public static final String TOPIC_CHANNEL = "topicChannel";
    public static final String CREDITS = "credits";

    private CacheNames() {
    }
}
