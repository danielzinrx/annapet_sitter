package br.com.annapetsitter.panel.service;

import br.com.annapetsitter.panel.dto.AppointmentDto;
import br.com.annapetsitter.panel.model.AppointmentStatus;
import br.com.annapetsitter.panel.model.CareAppointment;
import br.com.annapetsitter.panel.model.PaymentStatus;
import br.com.annapetsitter.panel.model.Pet;
import br.com.annapetsitter.panel.repository.CareAppointmentRepository;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AppointmentService {

    /** Limite de visitas geradas de uma só vez por uma recorrência. */
    static final int MAX_OCCURRENCES = 120;
    /** Duração assumida quando o cuidado não tem horário de término (para detectar conflitos). */
    static final int DEFAULT_DURATION_MINUTES = 60;

    private static final DateTimeFormatter DATE_BR = DateTimeFormatter.ofPattern("dd/MM");
    private static final DateTimeFormatter TIME_BR = DateTimeFormatter.ofPattern("HH:mm");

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
        if (month < 1 || month > 12) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mês inválido");
        }
        YearMonth ym = YearMonth.of(year, month);
        return listBetween(ym.atDay(1), ym.atEndOfMonth());
    }

    @Transactional(readOnly = true)
    public List<AppointmentDto.Response> listByDay(LocalDate date) {
        return listBetween(date, date);
    }

    @Transactional(readOnly = true)
    public List<AppointmentDto.Response> listByPet(Long petId) {
        // Garante 404 para pets removidos da lista ativa (em vez de expor o histórico deles).
        petService.findActivePet(petId);
        return appointmentRepository.findAllByPetIdOrderByServiceDateAscStartTimeAsc(petId)
                .stream()
                .map(AppointmentDto.Response::fromEntity)
                .toList();
    }

    @Transactional
    public AppointmentDto.Response create(AppointmentDto.Request request, String actorUsername) {
        Pet pet = petService.findActivePet(request.petId());
        validateTimes(request);
        List<LocalDate> dates = occurrenceDates(request);

        if (!Boolean.TRUE.equals(request.allowConflict())) {
            for (LocalDate date : dates) {
                checkConflict(date, request.startTime(), request.endTime(), null);
            }
        }

        boolean recurring = dates.size() > 1;
        String seriesId = recurring ? UUID.randomUUID().toString() : null;
        CareAppointment first = null;
        for (LocalDate date : dates) {
            CareAppointment appointment = new CareAppointment();
            applyFields(appointment, pet, request, actorUsername);
            appointment.setServiceDate(date);
            appointment.setSeriesId(seriesId);
            if (recurring) {
                // Cada visita da série começa "do zero": agendada, sem checklist nem pagamento.
                appointment.setStatus(AppointmentStatus.AGENDADO);
                appointment.setChecklistFed(false);
                appointment.setChecklistWalked(false);
                appointment.setChecklistAffection(false);
                appointment.setPaymentStatus(PaymentStatus.PENDENTE);
                appointment.setStartedAt(null);
                appointment.setFinishedAt(null);
            }
            CareAppointment saved = appointmentRepository.save(appointment);
            if (first == null) {
                first = saved;
            }
        }

        String summary = recurring
                ? "Agendou " + dates.size() + " visitas recorrentes de " + first.getServiceType().getLabel()
                        + " para " + pet.getName() + " (" + dates.get(0).format(DATE_BR)
                        + " a " + dates.get(dates.size() - 1).format(DATE_BR) + ")"
                : "Agendou " + first.getServiceType().getLabel() + " para " + pet.getName()
                        + " em " + first.getServiceDate();
        auditLogService.record(actorUsername, "CREATE", "APPOINTMENT", first.getId(), summary);
        return AppointmentDto.Response.fromEntity(first);
    }

    @Transactional
    public AppointmentDto.Response update(Long id, AppointmentDto.Request request, String actorUsername) {
        CareAppointment appointment = findAppointment(id);
        Pet pet = petService.findActivePet(request.petId());
        validateTimes(request);
        if (!Boolean.TRUE.equals(request.allowConflict())) {
            checkConflict(request.serviceDate(), request.startTime(), request.endTime(), id);
        }
        AppointmentStatus previousStatus = appointment.getStatus();
        applyFields(appointment, pet, request, actorUsername);
        trackExecution(appointment, previousStatus);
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
        AppointmentStatus previousStatus = appointment.getStatus();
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
        if (request.paymentStatus() != null) {
            appointment.setPaymentStatus(request.paymentStatus());
        }
        appointment.setUpdatedBy(actorUsername);
        trackExecution(appointment, previousStatus);
        CareAppointment saved = appointmentRepository.save(appointment);

        String detail = request.paymentStatus() != null && request.status() == null
                ? "Pagamento de " + saved.getPet().getName() + " -> " + saved.getPaymentStatus().getLabel()
                : "Atualizou cuidado de " + saved.getPet().getName() + " -> " + saved.getStatus().getLabel();
        auditLogService.record(actorUsername, "STATUS_CHANGE", "APPOINTMENT", saved.getId(), detail);
        return AppointmentDto.Response.fromEntity(saved);
    }

    /**
     * Remove um agendamento. Com {@code wholeSeries = true}, remove também as próximas visitas da mesma série
     * (a partir da data deste agendamento).
     */
    @Transactional
    public void delete(Long id, boolean wholeSeries, String actorUsername) {
        CareAppointment appointment = findAppointment(id);
        String petName = appointment.getPet().getName();
        LocalDate date = appointment.getServiceDate();

        if (wholeSeries && appointment.getSeriesId() != null) {
            List<CareAppointment> series = appointmentRepository
                    .findAllBySeriesIdAndServiceDateGreaterThanEqual(appointment.getSeriesId(), date);
            appointmentRepository.deleteAll(series);
            auditLogService.record(
                    actorUsername,
                    "DELETE",
                    "APPOINTMENT",
                    id,
                    "Removeu " + series.size() + " visitas recorrentes de " + petName + " a partir de " + date
            );
            return;
        }

        appointmentRepository.delete(appointment);
        auditLogService.record(
                actorUsername,
                "DELETE",
                "APPOINTMENT",
                id,
                "Removeu agendamento de " + petName + " (" + date + ")"
        );
    }

    private List<AppointmentDto.Response> listBetween(LocalDate from, LocalDate to) {
        return appointmentRepository
                .findAllByServiceDateBetweenOrderByServiceDateAscStartTimeAsc(from, to)
                .stream()
                .filter(a -> a.getPet().isActive())
                .map(AppointmentDto.Response::fromEntity)
                .toList();
    }

    private CareAppointment findAppointment(Long id) {
        return appointmentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Agendamento não encontrado"));
    }

    private void validateTimes(AppointmentDto.Request request) {
        if (request.endTime() != null && !request.endTime().isAfter(request.startTime())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "O horário de fim deve ser depois do horário de início");
        }
    }

    /** Datas em que o cuidado acontece: apenas a data informada ou, com recorrência, cada dia escolhido até o fim. */
    List<LocalDate> occurrenceDates(AppointmentDto.Request request) {
        LocalDate start = request.serviceDate();
        LocalDate until = request.repeatUntil();
        if (until == null) {
            return List.of(start);
        }
        if (until.isBefore(start)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "A data final da recorrência deve ser igual ou depois da data inicial");
        }
        if (ChronoUnit.DAYS.between(start, until) > 366) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A recorrência pode durar no máximo 1 ano");
        }

        Set<DayOfWeek> weekdays = (request.repeatWeekdays() == null || request.repeatWeekdays().isEmpty())
                ? EnumSet.of(start.getDayOfWeek())
                : EnumSet.copyOf(request.repeatWeekdays());

        List<LocalDate> dates = new ArrayList<>();
        for (LocalDate d = start; !d.isAfter(until); d = d.plusDays(1)) {
            if (weekdays.contains(d.getDayOfWeek())) {
                dates.add(d);
                if (dates.size() > MAX_OCCURRENCES) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "A recorrência gera visitas demais (máximo de " + MAX_OCCURRENCES + " de uma vez)");
                }
            }
        }
        if (dates.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Nenhuma data encontrada para os dias da semana escolhidos");
        }
        return dates;
    }

    /** Lança 409 se o horário se sobrepõe a outro cuidado não cancelado do mesmo dia. */
    private void checkConflict(LocalDate date, LocalTime start, LocalTime end, Long ignoreId) {
        int newStart = toMinutes(start);
        int newEnd = end != null ? toMinutes(end) : newStart + DEFAULT_DURATION_MINUTES;

        for (CareAppointment other : appointmentRepository
                .findAllByServiceDateAndStatusNot(date, AppointmentStatus.CANCELADO)) {
            if (ignoreId != null && ignoreId.equals(other.getId())) {
                continue;
            }
            if (!other.getPet().isActive()) {
                continue;
            }
            int otherStart = toMinutes(other.getStartTime());
            int otherEnd = other.getEndTime() != null
                    ? toMinutes(other.getEndTime())
                    : otherStart + DEFAULT_DURATION_MINUTES;
            if (newStart < otherEnd && otherStart < newEnd) {
                String otherRange = other.getStartTime().format(TIME_BR)
                        + (other.getEndTime() != null ? "–" + other.getEndTime().format(TIME_BR) : "");
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Conflito de horário em " + date.format(DATE_BR) + " com " + other.getPet().getName()
                                + " (" + otherRange + ").");
            }
        }
    }

    private static int toMinutes(LocalTime time) {
        return time.getHour() * 60 + time.getMinute();
    }

    /** Registra o início e o fim reais do cuidado quando o status muda. */
    private void trackExecution(CareAppointment appointment, AppointmentStatus previousStatus) {
        AppointmentStatus current = appointment.getStatus();
        if (current == previousStatus) {
            return;
        }
        LocalDateTime now = LocalDateTime.now();
        if (current == AppointmentStatus.EM_ANDAMENTO && appointment.getStartedAt() == null) {
            appointment.setStartedAt(now);
        }
        if (current == AppointmentStatus.CONCLUIDO) {
            if (appointment.getStartedAt() == null) {
                appointment.setStartedAt(now);
            }
            appointment.setFinishedAt(now);
        } else {
            appointment.setFinishedAt(null);
        }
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
        appointment.setNotes(blankToNull(request.notes()));
        appointment.setReportNotes(blankToNull(request.reportNotes()));
        appointment.setPrice(request.price() != null ? request.price() : pet.getDefaultPrice());
        appointment.setPaymentStatus(
                request.paymentStatus() != null ? request.paymentStatus() : PaymentStatus.PENDENTE);
        appointment.setUpdatedBy(actorUsername);
        // Em um novo agendamento o status anterior é o padrão (AGENDADO); no update() o chamador cuida disso.
        if (appointment.getId() == null) {
            trackExecution(appointment, AppointmentStatus.AGENDADO);
        }
    }

    private static String blankToNull(String value) {
        return value != null && !value.isBlank() ? value.trim() : null;
    }
}
