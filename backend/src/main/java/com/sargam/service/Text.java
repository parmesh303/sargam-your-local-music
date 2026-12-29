package com.sargam.service;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/** String normalization used for de-duplication and relevance scoring across providers. */
public final class Text {

    private static final Pattern BRACKETS = Pattern.compile("\\([^)]*\\)|\\[[^]]*]|\\{[^}]*}");
    private static final Pattern FEAT = Pattern.compile("\\s+(feat\\.?|ft\\.?|featuring)\\s+.*$", Pattern.CASE_INSENSITIVE);
    private static final Pattern DIACRITICS = Pattern.compile("\\p{M}+");
    private static final Pattern NON_WORD = Pattern.compile("[^\\p{L}\\p{N}]+");
    private static final Pattern ARTIST_SPLIT = Pattern.compile("\\s*(,|&|\\band\\b|\\bx\\b|\\bfeat\\.?|\\bft\\.?|\\bwith\\b)\\s*",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern NOISE = Pattern.compile(
            "\\b(official|music|full|video|videos|song|songs|lyrical|lyrics?|audio|jukebox|hd|4k|8k|remastered|"
                    + "version|from|the|movie|film|ost|original|motion|picture|soundtrack|title|track)\\b");
    private static final Pattern FROM_ALBUM = Pattern.compile("from\\s+[\"“']([^\"”']+)[\"”']", Pattern.CASE_INSENSITIVE);

    private Text() {
    }

    /** Lowercase, strip diacritics and punctuation, collapse spaces. Keeps Devanagari and other scripts intact. */
    public static String norm(String s) {
        if (s == null) return "";
        String n = Normalizer.normalize(s, Normalizer.Form.NFKD);
        n = DIACRITICS.matcher(n).replaceAll("");
        return NON_WORD.matcher(n.toLowerCase()).replaceAll(" ").trim();
    }

    /** Key identifying a song title regardless of decorations like "(From ...)", "feat." or "Official Video". */
    public static String titleKey(String title) {
        if (title == null) return "";
        String t = BRACKETS.matcher(title).replaceAll(" ");
        t = FEAT.matcher(t).replaceAll("");
        int dash = t.indexOf(" - ");
        if (dash > 0) t = t.substring(0, dash);
        String n = NOISE.matcher(norm(t)).replaceAll(" ");
        return n.replaceAll("\\s+", " ").trim();
    }

    public static List<String> splitArtists(String s) {
        if (s == null || s.isBlank()) return List.of();
        return Arrays.stream(ARTIST_SPLIT.split(s))
                .map(String::trim)
                .filter(a -> !a.isEmpty())
                .distinct()
                .toList();
    }

    public static Set<String> artistKeys(List<String> artists) {
        return artists == null ? Set.of() : artists.stream()
                .flatMap(a -> splitArtists(a).stream())
                .map(Text::norm)
                .filter(a -> a.length() > 1)
                .collect(Collectors.toCollection(LinkedHashSet::new));
    }

    public static Set<String> tokens(String s) {
        return Arrays.stream(norm(s).split(" "))
                .filter(t -> !t.isBlank())
                .collect(Collectors.toCollection(LinkedHashSet::new));
    }

    /** Extracts the movie name from titles such as {@code Kesariya (From "Brahmastra")}. */
    public static String albumFromTitle(String title) {
        if (title == null) return null;
        var m = FROM_ALBUM.matcher(title);
        return m.find() ? m.group(1).trim() : null;
    }

    /** Removes "(From ...)" style suffixes for display. */
    public static String cleanTitle(String title) {
        if (title == null) return null;
        String t = title.replaceAll("\\s*[(\\[]\\s*[Ff]rom\\s+[\"“'][^)\\]]*[)\\]]", "");
        return t.isBlank() ? title.trim() : t.trim();
    }

    public static Integer year(String date) {
        if (date == null || date.length() < 4) return null;
        try {
            return Integer.parseInt(date.substring(0, 4));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    public static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    /** Folds common Hindi transliteration variants: "Lag Jaa Gale" == "Lag Ja Gale", "Deewana" == "Diwana". */
    public static String fold(String s) {
        return s.replace("aa", "a").replace("ee", "i").replace("oo", "u").replace("ph", "f").replace("w", "v");
    }
}
