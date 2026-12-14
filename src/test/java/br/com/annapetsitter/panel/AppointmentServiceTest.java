package br.com.annapetsitter.panel;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import br.com.annapetsitter.panel.dto.AppointmentDto;
import br.com.annapetsitter.panel.dto.FinanceDto;
import br.com.annapetsitter.panel.dto.PetDto;
import br.com.annapetsitter.panel.model.AppointmentStatus;
import br.com.annapetsitter.panel.model.PaymentStatus;
import br.com.annapetsitter.panel.model.PetSpecies;
import br.com.annapetsitter.panel.model.ServiceType;
import br.com.annapetsitter.panel.service.AppointmentService;
import br.com.annapetsitter.panel.service.FinanceService;
import br.com.annapetsitter.panel.service.PetService;
import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class AppointmentServiceTest {

    private static final String ACTOR = "anna";
    // 14/12/2026 é uma segunda-feira.
    private static final LocalDate MONDAY = LocalDate.of(2026, 12, 14);

    @Autowired
    private AppointmentService appointmentService;
    @Autowired
    private PetService petService;
    @Autowired
    private FinanceService financeService;

    private Long thorId;
    private Long lunaId;

    @BeforeEach
    void setUp() {
        thorId = createPet("Thor", new BigDecimal("40.00")).id();
        lunaId = createPet("Luna", null).id();
    }

    @Test
    void recurrenceCreatesOneVisitPerSelectedWeekdayInSameSeries() {
        appointmentService.create(
                request(thorId, MONDAY, "09:00", "10:00", List.of(DayOfWeek.MONDAY, DayOfWeek.WEDNESDAY, DayOfWeek.FRIDAY),
                        LocalDate.of(2026, 12, 25), false),
                ACTOR);

        List<AppointmentDto.Response> month = appointmentService.listByMonth(2026, 12);
        assertEquals(6, month.size());
        String seriesId = month.get(0).seriesId();
        assertNotNull(seriesId);
        assertTrue(month.stream().allMatch(a -> seriesId.equals(a.seriesId())));
        assertTrue(month.stream().allMatch(a -> a.status() == AppointmentStatus.AGENDADO));
    }

    @Test
    void singleVisitHasNoSeries() {
        AppointmentDto.Response created = appointmentService.create(
                request(thorId, MONDAY, "09:00", "10:00", null, null, false), ACTOR);
        assertNull(created.seriesId());
    }

    @Test
    void overlappingVisitIsRejectedUnlessConflictIsAllowed() {
        appointmentService.create(request(thorId, MONDAY, "09:00", "10:00", null, null, false), ACTOR);

        ResponseStatusException conflict = assertThrows(ResponseStatusException.class, () ->
                appointmentService.create(request(lunaId, MONDAY, "09:30", "10:30", null, null, false), ACTOR));
        assertEquals(HttpStatus.CONFLICT, conflict.getStatusCode());

        // Horário seguinte (encosta no fim da outra visita) não conflita.
        appointmentService.create(request(lunaId, MONDAY, "10:00", "11:00", null, null, false), ACTOR);
        // Com allowConflict o conflito é aceito.
        appointmentService.create(request(lunaId, MONDAY, "09:30", "10:30", null, null, true), ACTOR);
        assertEquals(3, appointmentService.listByDay(MONDAY).size());
    }

    @Test
    void endTimeMustBeAfterStartTime() {
        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () ->
                appointmentService.create(request(thorId, MONDAY, "10:00", "09:00", null, null, false), ACTOR));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void recurrenceUntilBeforeStartIsRejected() {
        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () ->
                appointmentService.create(
                        request(thorId, MONDAY, "09:00", null, null, MONDAY.minusDays(1), false), ACTOR));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void deletingWholeSeriesRemovesThisAndFollowingVisitsOnly() {
        appointmentService.create(
                request(thorId, MONDAY, "09:00", null, List.of(DayOfWeek.MONDAY), LocalDate.of(2026, 12, 28), false),
                ACTOR);
        List<AppointmentDto.Response> all = appointmentService.listByMonth(2026, 12);
        assertEquals(3, all.size()); // 14, 21 e 28/12

        appointmentService.delete(all.get(1).id(), true, ACTOR);

        List<AppointmentDto.Response> remaining = appointmentService.listByMonth(2026, 12);
        assertEquals(1, remaining.size());
        assertEquals(MONDAY, remaining.get(0).serviceDate());
    }

    @Test
    void statusChangesRecordRealStartAndFinish() {
        AppointmentDto.Response created = appointmentService.create(
                request(thorId, MONDAY, "09:00", "10:00", null, null, false), ACTOR);
        assertNull(created.startedAt());

        AppointmentDto.Response started = appointmentService.patchStatus(created.id(),
                new AppointmentDto.StatusPatchRequest(AppointmentStatus.EM_ANDAMENTO, null, null, null, null), ACTOR);
        assertNotNull(started.startedAt());
        assertNull(started.finishedAt());

        AppointmentDto.Response done = appointmentService.patchStatus(created.id(),
                new AppointmentDto.StatusPatchRequest(AppointmentStatus.CONCLUIDO, null, null, null, null), ACTOR);
        assertNotNull(done.finishedAt());
    }

    @Test
    void financeSummaryUsesPetDefaultPriceAndSeparatesPaidFromPending() {
        // Thor tem valor padrão de R$ 40; Luna não tem (conta como 0).
        AppointmentDto.Response a = appointmentService.create(
                request(thorId, MONDAY, "09:00", "10:00", null, null, false), ACTOR);
        appointmentService.create(request(thorId, MONDAY.plusDays(1), "09:00", "10:00", null, null, false), ACTOR);
        appointmentService.create(request(lunaId, MONDAY, "11:00", "12:00", null, null, false), ACTOR);

        appointmentService.patchStatus(a.id(),
                new AppointmentDto.StatusPatchRequest(null, null, null, null, PaymentStatus.PAGO), ACTOR);

        FinanceDto.Summary summary = financeService.summarize(2026, 12);
        assertEquals(3, summary.visits());
        assertEquals(0, new BigDecimal("80.00").compareTo(summary.total()));
        assertEquals(0, new BigDecimal("40.00").compareTo(summary.paid()));
        assertEquals(0, new BigDecimal("40.00").compareTo(summary.pending()));
    }

    @Test
    void removedPetHistoryIsNotReachable() {
        petService.delete(thorId, ACTOR);
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> appointmentService.listByPet(thorId));
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    private PetDto.Response createPet(String name, BigDecimal defaultPrice) {
        return petService.create(new PetDto.Request(
                name, PetSpecies.CACHORRO, null, null, null, null, false,
                "Tutor " + name, "(61) 99999-9999", null, "Águas Claras", "Rua 1, Lote 2",
                null, null, null, null, null, null, null, null, defaultPrice, null), ACTOR);
    }

    private AppointmentDto.Request request(
            Long petId, LocalDate date, String start, String end,
            List<DayOfWeek> weekdays, LocalDate repeatUntil, boolean allowConflict
    ) {
        return new AppointmentDto.Request(
                petId, date, LocalTime.parse(start), end != null ? LocalTime.parse(end) : null,
                ServiceType.PASSEIO, null, false, false, false, null, null, null, null,
                allowConflict, weekdays, repeatUntil);
    }
}
