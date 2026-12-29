package com.sargam.provider;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class WikipediaClientTest {

    @Test
    void readsLinkedInfoboxValues() {
        String wikitext = """
                {{Infobox song
                | name          = Kesariya
                | composer      = Pritam
                | lyricist      = [[Amitabh Bhattacharya]]<ref>{{cite web|url=x}}</ref>
                }}""";
        assertThat(WikipediaClient.field(wikitext, "composer")).containsExactly("Pritam");
        assertThat(WikipediaClient.field(wikitext, "lyricist")).containsExactly("Amitabh Bhattacharya");
    }

    @Test
    void readsMultiLineListTemplates() {
        String wikitext = """
                {{Infobox film
                | music          = {{ubl
                  | [[Mithoon]]
                  | [[Ankit Tiwari]]
                  | [[Jeet Gannguli]]
                  }}
                | cinematography = Vishnu Rao
                }}""";
        assertThat(WikipediaClient.field(wikitext, "music"))
                .containsExactly("Mithoon", "Ankit Tiwari", "Jeet Gannguli");
    }

    @Test
    void fallsBackToNextFieldName() {
        String wikitext = "| writer = [[Gulzar|Sampooran Singh Gulzar]]\n";
        assertThat(WikipediaClient.field(wikitext, "lyricist", "writer")).containsExactly("Sampooran Singh Gulzar");
    }

    @Test
    void readsPerTrackCreditsFromSoundtrackListing() {
        String wikitext = """
                {{Track listing
                | title1 = Sunn Raha Hai
                | music1 = [[Ankit Tiwari]]
                | lyrics1 = [[Sandeep Nath]]
                | title2 = Tum Hi Ho
                | music2 = [[Mithoon]]
                | lyrics2 = Mithoon
                }}""";
        var credits = WikipediaClient.trackCredits(wikitext, "Tum Hi Ho");
        assertThat(credits.music()).containsExactly("Mithoon");
        assertThat(credits.lyrics()).containsExactly("Mithoon");
    }
}
