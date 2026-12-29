package com.sargam.web;

import com.sargam.service.PresenceService;
import com.sargam.service.PresenceService.Stats;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class PresenceController {

    public record Heartbeat(@NotNull @Pattern(regexp = "[A-Za-z0-9-]{8,64}") String visitorId,
                            boolean listening,
                            boolean newVisit) {}

    private final PresenceService presence;

    public PresenceController(PresenceService presence) {
        this.presence = presence;
    }

    @PostMapping("/presence")
    public ResponseEntity<Stats> heartbeat(@Valid @RequestBody Heartbeat body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(presence.heartbeat(body.visitorId(), body.listening(), body.newVisit()));
    }

    @GetMapping("/stats")
    public ResponseEntity<Stats> stats() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(presence.stats());
    }
}
