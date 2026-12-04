package br.com.annapetsitter.panel.config;

import br.com.annapetsitter.panel.model.AppUser;
import br.com.annapetsitter.panel.model.UserRole;
import br.com.annapetsitter.panel.repository.AppUserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Garante que apenas os dois usuarios autorizados (Admin e Anna) existam no banco ao iniciar.
 */
@Component
public class DataInitializer implements CommandLineRunner {

    private final AppUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.security.admin.username}")
    private String adminUsername;

    @Value("${app.security.admin.display-name}")
    private String adminDisplayName;

    @Value("${app.security.admin.password}")
    private String adminPassword;

    @Value("${app.security.anna.username}")
    private String annaUsername;

    @Value("${app.security.anna.display-name}")
    private String annaDisplayName;

    @Value("${app.security.anna.password}")
    private String annaPassword;

    public DataInitializer(AppUserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        ensureUser(adminUsername, adminDisplayName, adminPassword, UserRole.ADMIN);
        ensureUser(annaUsername, annaDisplayName, annaPassword, UserRole.PET_SITTER);
    }

    private void ensureUser(String username, String displayName, String rawPassword, UserRole role) {
        AppUser user = userRepository.findByUsername(username).orElse(null);
        if (user == null) {
            user = new AppUser();
            user.setUsername(username);
            user.setDisplayName(displayName);
            user.setPasswordHash(passwordEncoder.encode(rawPassword));
            user.setRole(role);
            user.setActive(true);
            userRepository.save(user);
            return;
        }
        if (!displayName.equals(user.getDisplayName())) {
            user.setDisplayName(displayName);
            userRepository.save(user);
        }
    }
}

