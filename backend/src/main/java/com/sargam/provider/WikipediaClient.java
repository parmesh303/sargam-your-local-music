package com.sargam.provider;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

import com.sargam.config.CacheNames;
import com.sargam.service.Text;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * Wikipedia (CC BY-SA) infoboxes for song credits: "Infobox song" composer/lyricist,
 * falling back to the film's "Infobox film" music field for the music director.
 */
@Component
public class WikipediaClient {

    private static final Pattern REF = Pattern.compile("(?s)<ref[^>]*/>|<ref[^>]*>.*?</ref>|<!--.*?-->");
    private static final Pattern LINK = Pattern.compile("\\[\\[(?:[^|\\]]*\\|)?([^\\]]*)]]");
    private static final Pattern LIST_TEMPLATE = Pattern.compile("(?i)\\{\\{\\s*(ubl|unbulleted list|plainlist|plain list|hlist|flatlist|nowrap)\\s*\\|?");
    private static final Pattern OTHER_TEMPLATE = Pattern.compile("\\{\\{[^{}]*}}");
    private static final Pattern SEPARATORS = Pattern.compile("\\s*(?:\\||\\n|\\*|<br\\s*/?>|,|;|\\band\\b|&)\\s*", Pattern.CASE_INSENSITIVE);

    public record WikiCredits(List<String> composers, List<String> lyricists) {
        public boolean isEmpty() {
            return composers.isEmpty() && lyricists.isEmpty();
        }
    }

    private final RestClient http;

    public WikipediaClient(RestClient baseRestClient) {
        this.http = baseRestClient.mutate().baseUrl("https://en.wikipedia.org/w/api.php").build();
    }

    @Cacheable(cacheNames = CacheNames.CREDITS, key = "'wiki:' + #title.toLowerCase() + '|' + #artist.toLowerCase() + '|' + (#album == null ? '' : #album.toLowerCase())")
    public WikiCredits credits(String title, String artist, String album) {
        List<String> composers = new ArrayList<>();
        List<String> lyricists = new ArrayList<>();

        findPage("\"" + title + "\" song " + artist, title, "infobox song", artist, album).ifPresent(wikitext -> {
            composers.addAll(field(wikitext, "composer", "music", "writer"));
            lyricists.addAll(field(wikitext, "lyricist", "lyrics"));
        });
        if ((composers.isEmpty() || lyricists.isEmpty()) && album != null && !album.isBlank()) {
            // Soundtrack pages list music and lyrics per track: the most precise source for film songs.
            findPage(album + " soundtrack", album, "track listing", null, null, true).ifPresent(wikitext -> {
                TrackCredits t = trackCredits(wikitext, title);
                if (composers.isEmpty()) composers.addAll(t.music());
                if (lyricists.isEmpty()) lyricists.addAll(t.lyrics());
            });
        }
        if ((composers.isEmpty() || lyricists.isEmpty()) && album != null && !album.isBlank()) {
            // Older films keep the soundtrack (track list or prose) inside the film article itself.
            findPage(album + " film", album, "infobox film", null, null, true).ifPresent(wikitext -> {
                TrackCredits t = trackCredits(wikitext, title);
                if (composers.isEmpty()) composers.addAll(t.music().isEmpty() ? songComposers(field(wikitext, "music"), wikitext) : t.music());
                if (lyricists.isEmpty()) lyricists.addAll(t.lyrics().isEmpty() ? lyricsFromProse(wikitext) : t.lyrics());
            });
        }
        return new WikiCredits(composers, lyricists);
    }

    private static final Pattern LYRICS_PROSE = Pattern.compile(
            "(?i)lyric(?:s|ist)[^.\\n]{0,60}?(?:by|penned by|written by)\\s*\\[\\[(?:[^|\\]]*\\|)?([^\\]]+)]]");

    /** "…with lyrics written by [[Javed Akhtar]]" in the film's music section. */
    static List<String> lyricsFromProse(String wikitext) {
        var m = LYRICS_PROSE.matcher(wikitext);
        return m.find() ? List.of(m.group(1).trim()) : List.of();
    }

    record TrackCredits(List<String> music, List<String> lyrics) {
    }

    /** Reads {@code {{Track listing | titleN = … | musicN = … | lyricsN = …}}} for the matching song. */
    static TrackCredits trackCredits(String wikitext, String songTitle) {
        String wanted = Text.titleKey(songTitle);
        var titles = Pattern.compile("(?im)^\\s*\\|\\s*title(\\d+)\\s*=(.*)$").matcher(wikitext);
        while (titles.find()) {
            List<String> cleaned = clean(titles.group(2));
            String key = cleaned.isEmpty() ? "" : Text.titleKey(cleaned.getFirst());
            if (key.isEmpty() || !key.equals(wanted)) continue;
            String n = titles.group(1);
            List<String> music = field(wikitext, "music" + n, "composer" + n);
            List<String> lyrics = field(wikitext, "lyrics" + n, "lyricist" + n);
            List<String> writers = field(wikitext, "writer" + n);
            return new TrackCredits(music.isEmpty() ? writers : music, lyrics.isEmpty() ? writers : lyrics);
        }
        // Single-composer albums often state it once: "| music_credits = yes" is absent, but "| all_music = X".
        return new TrackCredits(field(wikitext, "all_music"), field(wikitext, "all_lyrics"));
    }

    /** Film infobox "music" often reads "Songs: A, B / Score: C"; keep the song composers only. */
    private static List<String> songComposers(List<String> names, String wikitext) {
        String lower = wikitext.toLowerCase();
        if (!lower.contains("score:") && !lower.contains("score :")) return names.stream().filter(n -> !n.endsWith(":")).toList();
        List<String> out = new ArrayList<>();
        boolean inSongs = true;
        for (String n : names) {
            String l = n.toLowerCase();
            if (l.startsWith("songs")) { inSongs = true; continue; }
            if (l.startsWith("score") || l.startsWith("background")) { inSongs = false; continue; }
            if (inSongs && !n.endsWith(":")) out.add(n);
        }
        return out;
    }

    private Optional<String> findPage(String query, String mustStartWith, String infobox, String artist, String album) {
        return findPage(query, mustStartWith, infobox, artist, album, false);
    }

    /** First search hit whose title starts with {@code mustStartWith} and whose text has the expected template. */
    private Optional<String> findPage(String query, String mustStartWith, String infobox, String artist, String album,
                                      boolean fullPage) {
        JsonNode search = http.get().uri(b -> b.queryParam("action", "query").queryParam("list", "search")
                        .queryParam("srsearch", query).queryParam("srlimit", 5).queryParam("srprop", "")
                        .queryParam("format", "json").build())
                .retrieve().body(JsonNode.class);
        if (search == null) return Optional.empty();
        String prefix = Text.fold(Text.norm(mustStartWith));
        String exactKey = Text.fold(Text.titleKey(mustStartWith));
        for (JsonNode hit : search.path("query").path("search")) {
            String pageTitle = hit.path("title").asText();
            if (!Text.fold(Text.norm(pageTitle)).startsWith(prefix)) continue;
            String wikitext = wikitext(pageTitle, fullPage);
            if (wikitext == null || !wikitext.toLowerCase().contains(infobox)) continue;
            // Exact title ("Lag Jaa Gale (song)") is safe even for covers: they keep the original composer/lyricist.
            boolean exact = Text.fold(Text.titleKey(pageTitle)).equals(exactKey);
            // A partial title match must mention the singer or the movie ("Kesariya" must not credit "Kesariya Rangu").
            String norm = Text.norm(wikitext);
            boolean related = exact
                    || (artist != null && Text.artistKeys(List.of(artist)).stream().anyMatch(norm::contains))
                    || (album != null && norm.contains(Text.norm(album)))
                    || (artist == null && album == null);
            if (related) return Optional.of(wikitext);
        }
        return Optional.empty();
    }

    private String wikitext(String pageTitle, boolean fullPage) {
        JsonNode json = http.get().uri(b -> {
                    b.queryParam("action", "parse").queryParam("page", pageTitle).queryParam("prop", "wikitext")
                            .queryParam("format", "json").queryParam("formatversion", 2);
                    if (!fullPage) b.queryParam("section", 0);
                    return b.build();
                })
                .retrieve().body(JsonNode.class);
        return json == null ? null : json.path("parse").path("wikitext").asText(null);
    }

    /** Values of the first infobox field present among {@code names}, with wiki markup stripped. */
    static List<String> field(String wikitext, String... names) {
        String[] lines = wikitext.split("\n");
        for (String name : names) {
            Pattern start = Pattern.compile("^\\s*\\|\\s*" + name + "\\s*=(.*)$", Pattern.CASE_INSENSITIVE);
            for (int i = 0; i < lines.length; i++) {
                var m = start.matcher(lines[i]);
                if (!m.matches()) continue;
                StringBuilder value = new StringBuilder(m.group(1));
                // Multi-line templates such as {{ubl | A | B}} continue until their braces balance.
                while (depth(value) > 0 && i + 1 < lines.length) value.append('\n').append(lines[++i]);
                List<String> names2 = clean(value.toString());
                if (!names2.isEmpty()) return names2;
            }
        }
        return List.of();
    }

    private static int depth(CharSequence s) {
        String str = s.toString();
        return (str.length() - str.replace("{{", "").length()) / 2 - (str.length() - str.replace("}}", "").length()) / 2;
    }

    static List<String> clean(String raw) {
        String v = REF.matcher(raw).replaceAll(" ");
        v = LINK.matcher(v).replaceAll("$1");
        v = LIST_TEMPLATE.matcher(v).replaceAll("|");
        v = v.replace("}}", "|");
        String previous;
        do {
            previous = v;
            v = OTHER_TEMPLATE.matcher(v).replaceAll(" ");
        } while (!v.equals(previous));
        v = v.replaceAll("'''?", "").replaceAll("\\([^)]*\\)", " ");
        Set<String> out = new LinkedHashSet<>();
        for (String part : SEPARATORS.split(v)) {
            String name = part.replaceAll("\\s+", " ").trim();
            if (name.length() > 1 && name.length() < 60 && !name.contains("=") && !name.contains("{")) out.add(name);
        }
        return List.copyOf(out);
    }
}
