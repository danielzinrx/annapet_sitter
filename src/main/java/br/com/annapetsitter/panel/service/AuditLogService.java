package br.com.annapetsitter.panel.service;

import br.com.annapetsitter.panel.model.AuditLog;
import br.com.annapetsitter.panel.repository.AuditLogRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;

    public AuditLogService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional
    public void record(String actorUsername, String action, String entityType, Long entityId, String summary) {
        AuditLog log = new AuditLog();
        log.setActorUsername(actorUsername);
        log.setAction(action);
        log.setEntityType(entityType);
        log.setEntityId(entityId);
        log.setSummary(summary);
        auditLogRepository.save(log);
    }

    @Transactional(readOnly = true)
    public List<AuditLog> listRecent() {
        return auditLogRepository.findTop100ByOrderByCreatedAtDesc();
    }
}

