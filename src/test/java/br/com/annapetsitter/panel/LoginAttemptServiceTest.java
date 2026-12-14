package br.com.annapetsitter.panel;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import br.com.annapetsitter.panel.service.LoginAttemptService;
import org.junit.jupiter.api.Test;

class LoginAttemptServiceTest {

    @Test
    void blocksAfterMaxFailuresAndResetsOnSuccess() {
        LoginAttemptService service = new LoginAttemptService(3, 15);
        service.recordFailure("1.2.3.4");
        service.recordFailure("1.2.3.4");
        assertFalse(service.isBlocked("1.2.3.4"));

        service.recordFailure("1.2.3.4");
        assertTrue(service.isBlocked("1.2.3.4"));
        assertFalse(service.isBlocked("5.6.7.8"));

        service.recordSuccess("1.2.3.4");
        assertFalse(service.isBlocked("1.2.3.4"));
    }
}
