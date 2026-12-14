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

    private static final int MIN_PASSWORD_LENGTH = 10;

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
        validatePassword(username, rawPassword);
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
        boolean changed = false;
        if (!displayName.equals(user.getDisplayName())) {
            user.setDisplayName(displayName);
            changed = true;
        }
        // A senha do .env é a fonte da verdade: trocar no .env e reiniciar atualiza a senha no banco.
        if (!passwordEncoder.matches(rawPassword, user.getPasswordHash())) {
            user.setPasswordHash(passwordEncoder.encode(rawPassword));
            changed = true;
        }
        if (user.getRole() != role || !user.isActive()) {
            user.setRole(role);
            user.setActive(true);
            changed = true;
        }
        if (changed) {
            userRepository.save(user);
        }
    }

    private void validatePassword(String username, String rawPassword) {
        if (rawPassword == null || rawPassword.isBlank()
                || rawPassword.toLowerCase().startsWith("troque")
                || rawPassword.length() < MIN_PASSWORD_LENGTH) {
            throw new IllegalStateException(
                    "Defina uma senha real (mínimo de " + MIN_PASSWORD_LENGTH + " caracteres) para o usuário '"
                            + username + "' no arquivo .env antes de iniciar o painel.");
        }
    }
}

