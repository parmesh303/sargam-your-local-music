package com.sargam.provider;

/** Raised when a provider is temporarily unavailable (quota, rate limit, auth). Never surfaces to clients. */
public class ProviderUnavailableException extends RuntimeException {
    public ProviderUnavailableException(String message) {
        super(message);
    }
}
