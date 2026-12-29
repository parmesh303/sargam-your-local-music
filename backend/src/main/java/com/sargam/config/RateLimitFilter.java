package com.sargam.config;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Fixed-window per-IP rate limiter. Calls that fan out to quota-heavy providers (search, YouTube resolve)
 * get a stricter budget. Requests from our own Next.js server carrying the internal token are exempt.
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private final Cache<String, AtomicInteger> windows = Caffeine.newBuilder()
            .expireAfterWrite(Duration.ofMinutes(1))
            .maximumSize(100_000)
            .build();
    private final SargamProperties props;
    private final byte[] internalToken;

    public RateLimitFilter(SargamProperties props) {
        this.props = props;
        String token = props.internalToken();
        this.internalToken = token == null || token.isBlank() ? null : token.getBytes(StandardCharsets.UTF_8);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        // Heartbeats are cheap and arrive via the Next.js proxy, so they would otherwise eat the shared per-IP budget.
        return !request.getRequestURI().startsWith("/api/") || request.getRequestURI().equals("/api/v1/presence")
                || isInternal(request);
    }

    private boolean isInternal(HttpServletRequest request) {
        String header = request.getHeader("X-Sargam-Internal");
        return internalToken != null && header != null
                && MessageDigest.isEqual(internalToken, header.getBytes(StandardCharsets.UTF_8));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        boolean expensive = request.getRequestURI().startsWith("/api/v1/search")
                || request.getRequestURI().startsWith("/api/v1/resolve");
        int limit = expensive ? props.rateLimit().expensiveRequestsPerMinute() : props.rateLimit().requestsPerMinute();
        String key = (expensive ? "x:" : "n:") + request.getRemoteAddr();

        int count = windows.get(key, k -> new AtomicInteger()).incrementAndGet();
        if (count > limit) {
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setHeader("Retry-After", "60");
            response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
            response.getWriter().write("{\"title\":\"Too Many Requests\",\"status\":429}");
            return;
        }
        chain.doFilter(request, response);
    }
}
