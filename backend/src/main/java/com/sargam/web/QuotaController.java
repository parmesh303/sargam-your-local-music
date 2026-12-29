package com.sargam.web;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

import com.sargam.config.SargamProperties;
import com.sargam.provider.YouTubeProvider;
import com.sargam.provider.YouTubeProvider.QuotaSnapshot;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Today's YouTube quota usage for operators. Requires the internal token so it is usable on hosts that expose
 * only one port (where the actuator management port is unreachable).
 */
@RestController
@RequestMapping("/api/v1/admin")
public class QuotaController {

    private final YouTubeProvider youtube;
    private final byte[] token;

    public QuotaController(YouTubeProvider youtube, SargamProperties props) {
        this.youtube = youtube;
        String t = props.internalToken();
        this.token = t == null || t.isBlank() ? null : t.getBytes(StandardCharsets.UTF_8);
    }

    @GetMapping("/youtube-quota")
    public ResponseEntity<QuotaSnapshot> quota(@RequestHeader(value = "X-Sargam-Internal", required = false) String header) {
        if (token == null || header == null || !MessageDigest.isEqual(token, header.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(youtube.snapshot());
    }
}
