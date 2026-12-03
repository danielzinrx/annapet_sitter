package br.com.annapetsitter.panel.controller;

import br.com.annapetsitter.panel.model.AuditLog;
import br.com.annapetsitter.panel.service.AuditLogService;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/audit-logs")
@PreAuthorize("hasRole('ADMIN')")
public class AuditRestController {

    private final AuditLogService auditLogService;

    public AuditRestController(AuditLogService auditLogService) {
        this.auditLogService = auditLogService;
    }

    @GetMapping
    public List<AuditLog> listRecent() {
        return auditLogService.listRecent();
    }
}

