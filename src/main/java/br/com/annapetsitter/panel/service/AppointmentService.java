package br.com.annapetsitter.panel.service;

import br.com.annapetsitter.panel.dto.AppointmentDto;
import br.com.annapetsitter.panel.model.AppointmentStatus;
import br.com.annapetsitter.panel.model.CareAppointment;
import br.com.annapetsitter.panel.model.Pet;
import br.com.annapetsitter.panel.repository.CareAppointmentRepository;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AppointmentService {

    private final CareAppointmentRepository appointmentRepository;
    private final PetService petService;
    private final AuditLogService auditLogService;

    public AppointmentService(
            CareAppointmentRepository appointmentRepository,
            PetService petService,
            AuditLogService auditLogService
    ) {
        this.appointmentRepository = appointmentRepository;
        this.petService = petService;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public List<AppointmentDto.Response> listByMonth(int year, int month) {
        YearMonth ym = YearMonth.of(year, month);
        return appointmentRepository
                .findAllByServiceDateBetweenOrderByServiceDateAscStartTimeAsc(ym.atDay(1), ym.atEndOfMonth())
                .stream()
                .filter(a -> a.getPet().isActive())
                .map(AppointmentDto.Response::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AppointmentDto.Response> listByPet(Long petId) {
        return appointmentRepository.findAllByPetIdOrderByServiceDateAscStartTimeAsc(petId)
                .stream()
                .map(AppointmentDto.Response::fromEntity)
                .toList();
    }

    @Transactional
    public AppointmentDto.Response create(AppointmentDto.Request request, String actorUsername) {
        Pet pet = petService.findActivePet(request.petId());
        CareAppointment appointment = new CareAppointment();
        applyFields(appointment, pet, request, actorUsername);
        CareAppointment saved = appointmentRepository.save(appointment);

        auditLogService.record(
                actorUsername,
                "CREATE",
                "APPOINTMENT",
                saved.getId(),
                "Agendou " + saved.getServiceType().getLabel() + " para " + pet.getName() + " em " + saved.getServiceDate()
        );
        return AppointmentDto.Response.fromEntity(saved);
    }

    @Transactional
    public AppointmentDto.Response update(Long id, AppointmentDto.Request request, String actorUsername) {
        CareAppointment appointment = findAppointment(id);
        Pet pet = petService.findActivePet(request.petId());
        applyFields(appointment, pet, request, actorUsername);
        CareAppointment saved = appointmentRepository.save(appointment);

        auditLogService.record(
                actorUsername,
                "UPDATE",
                "APPOINTMENT",
                saved.getId(),
                "Atualizou agendamento de " + pet.getName() + " (" + saved.getServiceDate() + ")"
        );
        return AppointmentDto.Response.fromEntity(saved);
    }

    @Transactional
    public AppointmentDto.Response patchStatus(
            Long id,
            AppointmentDto.StatusPatchRequest request,
            String actorUsername
    ) {
        CareAppointment appointment = findAppointment(id);
        if (request.status() != null) {
            appointment.setStatus(request.status());
        }
        if (request.checklistFed() != null) {
            appointment.setChecklistFed(request.checklistFed());
        }
        if (request.checklistWalked() != null) {
            appointment.setChecklistWalked(request.checklistWalked());
        }
        if (request.checklistAffection() != null) {
            appointment.setChecklistAffection(request.checklistAffection());
        }
        appointment.setUpdatedBy(actorUsername);
        CareAppointment saved = appointmentRepository.save(appointment);

        auditLogService.record(
                actorUsername,
                "STATUS_CHANGE",
                "APPOINTMENT",
                saved.getId(),
                "Atualizou cuidado de " + saved.getPet().getName() + " -> " + saved.getStatus().getLabel()
        );
        return AppointmentDto.Response.fromEntity(saved);
    }

    @Transactional
    public void delete(Long id, String actorUsername) {
        CareAppointment appointment = findAppointment(id);
        String petName = appointment.getPet().getName();
        LocalDate date = appointment.getServiceDate();
        appointmentRepository.delete(appointment);

        auditLogService.record(
                actorUsername,
                "DELETE",
                "APPOINTMENT",
                id,
                "Removeu agendamento de " + petName + " (" + date + ")"
        );
    }

    private CareAppointment findAppointment(Long id) {
        return appointmentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Agendamento não encontrado"));
    }

    private void applyFields(
            CareAppointment appointment,
            Pet pet,
            AppointmentDto.Request request,
            String actorUsername
    ) {
        appointment.setPet(pet);
        appointment.setServiceDate(request.serviceDate());
        appointment.setStartTime(request.startTime());
        appointment.setEndTime(request.endTime());
        appointment.setServiceType(request.serviceType());
        appointment.setStatus(request.status() != null ? request.status() : AppointmentStatus.AGENDADO);
        appointment.setChecklistFed(request.checklistFed());
        appointment.setChecklistWalked(request.checklistWalked());
        appointment.setChecklistAffection(request.checklistAffection());
        appointment.setNotes(request.notes() != null && !request.notes().isBlank() ? request.notes().trim() : null);
        appointment.setUpdatedBy(actorUsername);
    }
}

