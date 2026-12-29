package com.sargam.web;

import java.time.Duration;
import java.util.List;
import java.util.Map;

import com.sargam.model.Dtos.AlbumDetails;
import com.sargam.model.Dtos.ArtistProfile;
import com.sargam.model.Dtos.Category;
import com.sargam.model.Dtos.CategoryFeed;
import com.sargam.model.Dtos.Credits;
import com.sargam.model.Dtos.HomeFeed;
import com.sargam.model.Dtos.Resolved;
import com.sargam.model.Dtos.SearchResponse;
import com.sargam.model.Dtos.SongDetails;
import com.sargam.model.Dtos.Suggestion;
import com.sargam.provider.MusicProvider;
import com.sargam.service.Categories;
import com.sargam.service.CatalogService;
import com.sargam.service.CreditsService;
import com.sargam.service.FeedService;
import com.sargam.service.HomeService;
import com.sargam.service.SearchService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
@Validated
public class MusicController {

    private static final CacheControl SHORT = CacheControl.maxAge(Duration.ofMinutes(5)).cachePublic();
    private static final CacheControl LONG = CacheControl.maxAge(Duration.ofHours(1)).cachePublic();

    private final SearchService search;
    private final HomeService home;
    private final FeedService feeds;
    private final CatalogService catalog;
    private final CreditsService credits;
    private final List<MusicProvider> providers;

    public MusicController(SearchService search, HomeService home, FeedService feeds, CatalogService catalog,
                           CreditsService credits, List<MusicProvider> providers) {
        this.search = search;
        this.home = home;
        this.feeds = feeds;
        this.catalog = catalog;
        this.credits = credits;
        this.providers = providers;
    }

    @GetMapping("/search")
    public ResponseEntity<SearchResponse> search(
            @RequestParam @NotBlank @Size(max = 100) String q,
            @RequestParam(defaultValue = "0") @Min(0) @Max(20) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size,
            @RequestParam(required = false) @Size(max = 100) String singer,
            @RequestParam(required = false) @Size(max = 150) String movie,
            @RequestParam(required = false) @Min(1900) @Max(2100) Integer year,
            @RequestParam(required = false) @Pattern(regexp = "itunes|spotify|youtube") String provider) {
        var filters = new SearchService.Filters(blankToNull(singer), blankToNull(movie), year, provider);
        return ResponseEntity.ok().cacheControl(SHORT).body(search.search(q, page, size, filters));
    }

    @GetMapping("/suggest")
    public ResponseEntity<List<Suggestion>> suggest(@RequestParam @NotBlank @Size(max = 60) String q) {
        return ResponseEntity.ok().cacheControl(SHORT).body(catalog.suggest(q.trim()));
    }

    @GetMapping("/home")
    public ResponseEntity<HomeFeed> home() {
        return ResponseEntity.ok().cacheControl(SHORT).body(home.home());
    }

    @GetMapping("/categories")
    public ResponseEntity<List<Category>> categories() {
        return ResponseEntity.ok().cacheControl(LONG)
                .body(Categories.ALL.stream().map(Categories.Definition::toDto).toList());
    }

    @GetMapping("/categories/{slug}")
    public ResponseEntity<CategoryFeed> category(@PathVariable @Pattern(regexp = "[a-z0-9-]{1,40}") String slug) {
        return ResponseEntity.ok().cacheControl(LONG).body(feeds.category(slug).orElseThrow(MusicController::notFound));
    }

    @GetMapping("/songs/{id}")
    public ResponseEntity<SongDetails> song(@PathVariable @Pattern(regexp = "(itunes|spotify|youtube):[A-Za-z0-9_-]{1,40}") String id) {
        return ResponseEntity.ok().cacheControl(LONG).body(catalog.song(id).orElseThrow(MusicController::notFound));
    }

    @GetMapping("/songs/{id}/credits")
    public ResponseEntity<Credits> credits(@PathVariable @Pattern(regexp = "(itunes|spotify|youtube):[A-Za-z0-9_-]{1,40}") String id) {
        return ResponseEntity.ok().cacheControl(LONG).body(credits.credits(id));
    }

    @GetMapping("/artists/{name}")
    public ResponseEntity<ArtistProfile> artist(@PathVariable @NotBlank @Size(max = 100) String name) {
        return ResponseEntity.ok().cacheControl(LONG).body(catalog.artist(name.trim()));
    }

    @GetMapping("/albums/{id}")
    public ResponseEntity<AlbumDetails> album(@PathVariable @Pattern(regexp = "\\d{1,15}") String id) {
        return ResponseEntity.ok().cacheControl(LONG).body(catalog.album(id).orElseThrow(MusicController::notFound));
    }

    @GetMapping("/resolve/youtube")
    public ResponseEntity<Resolved> resolveYouTube(@RequestParam @NotBlank @Size(max = 150) String title,
                                                   @RequestParam @NotBlank @Size(max = 100) String artist,
                                                   @RequestParam(required = false) @Size(max = 150) String album) {
        return ResponseEntity.ok().cacheControl(LONG)
                .body(catalog.resolveYouTube(title.trim(), artist.trim(), blankToNull(album)).orElseThrow(MusicController::notFound));
    }

    @GetMapping("/providers")
    public Map<String, Boolean> providers() {
        return providers.stream().collect(java.util.stream.Collectors.toMap(p -> p.id().id(), MusicProvider::enabled));
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
