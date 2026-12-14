package br.com.annapetsitter.panel.service;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Limita tentativas de login erradas por endereço IP (em memória): após {@code maxAttempts} falhas
 * o IP fica bloqueado por {@code lockMinutes}. Um login bem-sucedido zera o contador.
 */
@Service
public class LoginAttemptService {

    private record Entry(int failures, Instant lockedUntil) {}

    private final ConcurrentHashMap<String, Entry> attempts = new ConcurrentHashMap<>();
    private final int maxAttempts;
    private final Duration lockDuration;

    public LoginAttemptService(
            @Value("${app.security.login.max-attempts:5}") int maxAttempts,
            @Value("${app.security.login.lock-minutes:15}") long lockMinutes
    ) {
        this.maxAttempts = maxAttempts;
        this.lockDuration = Duration.ofMinutes(lockMinutes);
    }

    public void recordFailure(String key) {
        if (key == null) {
            return;
        }
        Instant now = Instant.now();
        attempts.compute(key, (k, current) -> {
            if (current == null || (current.lockedUntil() != null && !current.lockedUntil().isAfter(now))) {
                current = new Entry(0, null);
            }
            int failures = current.failures() + 1;
            Instant lockedUntil = failures >= maxAttempts ? now.plus(lockDuration) : current.lockedUntil();
            return new Entry(failures, lockedUntil);
        });
    }

    public void recordSuccess(String key) {
        if (key != null) {
            attempts.remove(key);
        }
    }

    public boolean isBlocked(String key) {
        if (key == null) {
            return false;
        }
        Entry entry = attempts.get(key);
        if (entry == null || entry.lockedUntil() == null) {
            return false;
        }
        if (entry.lockedUntil().isAfter(Instant.now())) {
            return true;
        }
        attempts.remove(key, entry);
        return false;
    }
}
