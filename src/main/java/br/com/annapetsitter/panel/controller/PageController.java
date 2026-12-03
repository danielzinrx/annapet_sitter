package br.com.annapetsitter.panel.controller;

import br.com.annapetsitter.panel.model.AppUser;
import br.com.annapetsitter.panel.model.PetSpecies;
import br.com.annapetsitter.panel.model.ServiceType;
import br.com.annapetsitter.panel.repository.AppUserRepository;
import br.com.annapetsitter.panel.service.AuditLogService;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class PageController {

    private final AppUserRepository userRepository;
    private final AuditLogService auditLogService;

    public PageController(AppUserRepository userRepository, AuditLogService auditLogService) {
        this.userRepository = userRepository;
        this.auditLogService = auditLogService;
    }

    @GetMapping("/login")
    public String login() {
        return "login";
    }

    @GetMapping("/")
    public String dashboard(Authentication authentication, Model model) {
        AppUser currentUser = userRepository.findByUsername(authentication.getName()).orElse(null);
        boolean isAdmin = authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));

        model.addAttribute("displayName", currentUser != null ? currentUser.getDisplayName() : authentication.getName());
        model.addAttribute("username", authentication.getName());
        model.addAttribute("isAdmin", isAdmin);
        model.addAttribute("speciesList", PetSpecies.values());
        model.addAttribute("serviceTypes", ServiceType.values());
        return "index";
    }

    @GetMapping("/admin")
    public String adminUpdates(Authentication authentication, Model model) {
        AppUser currentUser = userRepository.findByUsername(authentication.getName()).orElse(null);
        model.addAttribute("displayName", currentUser != null ? currentUser.getDisplayName() : authentication.getName());
        model.addAttribute("logs", auditLogService.listRecent());
        return "admin";
    }
}

