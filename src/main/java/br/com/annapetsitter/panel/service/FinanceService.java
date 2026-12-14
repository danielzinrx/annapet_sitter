package br.com.annapetsitter.panel.service;

import br.com.annapetsitter.panel.dto.FinanceDto;
import br.com.annapetsitter.panel.model.AppointmentStatus;
import br.com.annapetsitter.panel.model.CareAppointment;
import br.com.annapetsitter.panel.model.PaymentStatus;
import br.com.annapetsitter.panel.repository.CareAppointmentRepository;
import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class FinanceService {

    private final CareAppointmentRepository appointmentRepository;

    public FinanceService(CareAppointmentRepository appointmentRepository) {
        this.appointmentRepository = appointmentRepository;
    }

    /** Resumo financeiro do mês: visitas não canceladas, com valor recebido x a receber, por pet. */
    @Transactional(readOnly = true)
    public FinanceDto.Summary summarize(int year, int month) {
        if (month < 1 || month > 12) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mês inválido");
        }
        YearMonth ym = YearMonth.of(year, month);
        List<CareAppointment> appointments = appointmentRepository
                .findAllByServiceDateBetweenOrderByServiceDateAscStartTimeAsc(ym.atDay(1), ym.atEndOfMonth())
                .stream()
                .filter(a -> a.getStatus() != AppointmentStatus.CANCELADO)
                .filter(a -> a.getPet().isActive())
                .toList();

        Map<Long, Totals> byPet = new LinkedHashMap<>();
        Totals all = new Totals(null);
        for (CareAppointment appointment : appointments) {
            BigDecimal price = appointment.getPrice() != null ? appointment.getPrice() : BigDecimal.ZERO;
            boolean paid = appointment.getPaymentStatus() == PaymentStatus.PAGO;
            all.add(price, paid);
            byPet.computeIfAbsent(appointment.getPet().getId(), id -> new Totals(appointment.getPet().getName()))
                    .add(price, paid);
        }

        List<FinanceDto.PetLine> lines = byPet.entrySet().stream()
                .map(e -> new FinanceDto.PetLine(
                        e.getKey(),
                        e.getValue().petName,
                        e.getValue().visits,
                        e.getValue().total,
                        e.getValue().paid,
                        e.getValue().total.subtract(e.getValue().paid)))
                .sorted(Comparator.comparing(FinanceDto.PetLine::pending).reversed()
                        .thenComparing(FinanceDto.PetLine::petName, String.CASE_INSENSITIVE_ORDER))
                .toList();

        return new FinanceDto.Summary(
                year, month, all.visits, all.total, all.paid, all.total.subtract(all.paid), lines);
    }

    private static final class Totals {
        private final String petName;
        private long visits;
        private BigDecimal total = BigDecimal.ZERO;
        private BigDecimal paid = BigDecimal.ZERO;

        private Totals(String petName) {
            this.petName = petName;
        }

        private void add(BigDecimal price, boolean isPaid) {
            visits++;
            total = total.add(price);
            if (isPaid) {
                paid = paid.add(price);
            }
        }
    }
}
