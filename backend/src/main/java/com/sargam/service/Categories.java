package com.sargam.service;

import java.util.List;
import java.util.Optional;

import com.sargam.model.Dtos.Category;

/** Day-one Hindi categories. Each is backed by curated seed queries rather than stored songs. */
public final class Categories {

    public record Definition(String slug, String title, String description, String color, List<String> seeds,
                             Integer yearFrom, Integer yearTo, boolean decade) {
        public Category toDto() {
            return new Category(slug, title, description, color);
        }
    }

    public static final List<Definition> ALL = List.of(
            new Definition("latest-bollywood", "Latest Bollywood", "Fresh Hindi film releases", "#f26b3a",
                    List.of("bollywood new songs {year}", "hindi new song {year}"), null, null, false),
            new Definition("romantic", "Romantic", "Bollywood love songs", "#e0457b",
                    List.of("bollywood romantic songs", "hindi love songs"), null, null, false),
            new Definition("sad", "Sad", "Heartbreak and soulful songs", "#5b6ee1",
                    List.of("bollywood sad songs", "hindi sad song"), null, null, false),
            new Definition("dance", "Party & Dance", "Bollywood party hits", "#f5a623",
                    List.of("bollywood party songs", "bollywood dance hits"), null, null, false),
            new Definition("devotional", "Devotional", "Bhajans and aartis", "#e8a33d",
                    List.of("hindi bhajan", "aarti bhakti"), null, null, false),
            new Definition("ghazals", "Ghazals", "Jagjit Singh, Ghulam Ali and more", "#8e6cc1",
                    List.of("Jagjit Singh ghazal", "Ghulam Ali ghazal"), null, null, false),
            new Definition("indie-hindi", "Indie Hindi", "Independent Hindi music", "#2bb3a3",
                    List.of("Prateek Kuhad", "hindi indie"), null, null, false),
            new Definition("karaoke", "Karaoke", "Sing along – Bollywood karaoke with lyrics", "#14b8a6",
                    List.of("bollywood karaoke", "hindi karaoke with lyrics"), null, null, false),
            new Definition("evergreen", "Evergreen Hindi", "Timeless songs everyone knows", "#c9a227",
                    List.of("evergreen hindi songs", "Kishore Kumar hits"), null, null, false),
            new Definition("old-classics", "Old Bollywood Classics", "Golden era of Hindi film music", "#b5651d",
                    List.of("Lata Mangeshkar", "Mohammed Rafi"), 1950, 1979, false),

            new Definition("60s-classics", "60s Classics", "Kishore Kumar, Lata Mangeshkar", "#a0522d",
                    List.of("Lata Mangeshkar", "Mohammed Rafi"), 1960, 1969, true),
            new Definition("70s-classics", "70s Classics", "R. D. Burman, Mohammed Rafi", "#cd853f",
                    List.of("R. D. Burman", "Kishore Kumar"), 1970, 1979, true),
            new Definition("80s-hits", "80s Hits", "Kumar Sanu, Alka Yagnik", "#d2691e",
                    List.of("Bappi Lahiri", "Alka Yagnik"), 1980, 1989, true),
            new Definition("90s-hits", "90s Hits", "Udit Narayan, Sonu Nigam", "#e9573f",
                    List.of("Kumar Sanu", "Udit Narayan"), 1990, 1999, true),
            new Definition("2000s-hits", "2000s Hits", "Shaan, KK, Shreya Ghoshal", "#f26b3a",
                    List.of("KK", "Shreya Ghoshal"), 2000, 2009, true),
            new Definition("2010s-hits", "2010s Hits", "Arijit Singh, Neha Kakkar", "#ff7f50",
                    List.of("Arijit Singh", "Atif Aslam"), 2010, 2019, true));

    /** Popular singers shown on the home page. */
    public static final List<String> POPULAR_SINGERS = List.of(
            "Arijit Singh", "Shreya Ghoshal", "Lata Mangeshkar", "Kishore Kumar", "Sonu Nigam", "Atif Aslam",
            "Neha Kakkar", "A. R. Rahman", "Mohammed Rafi", "Sunidhi Chauhan", "Jubin Nautiyal", "Udit Narayan");

    /** Sections rendered on the home page, in order. */
    public static final List<String> HOME_SECTIONS = List.of(
            "latest-bollywood", "evergreen", "old-classics", "romantic", "sad", "dance", "karaoke", "devotional");

    private Categories() {
    }

    public static Optional<Definition> find(String slug) {
        return ALL.stream().filter(d -> d.slug().equals(slug)).findFirst();
    }
}
