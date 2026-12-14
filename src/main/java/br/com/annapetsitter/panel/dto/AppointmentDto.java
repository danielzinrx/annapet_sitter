package br.com.annapetsitter.panel.dto;

import br.com.annapetsitter.panel.model.AppointmentStatus;
import br.com.annapetsitter.panel.model.CareAppointment;
import br.com.annapetsitter.panel.model.PaymentStatus;
import br.com.annapetsitter.panel.model.PetSpecies;
import br.com.annapetsitter.panel.model.ServiceType;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

public class AppointmentDto {

    public record Request(
            @NotNull(message = "Selecione um pet")
            Long petId,
            @NotNull(message = "Data é obrigatória")
            LocalDate serviceDate,
            @NotNull(message = "Horário de início é obrigatório")
            LocalTime startTime,
            LocalTime endTime,
            @NotNull(message = "Tipo de cuidado é obrigatório")
            ServiceType serviceType,
            AppointmentStatus status,
            boolean checklistFed,
            boolean checklistWalked,
            boolean checklistAffection,
            String notes,
            String reportNotes,
            @DecimalMin(value = "0.0", message = "Valor da visita não pode ser negativo")
            @DecimalMax(value = "99999.99", message = "Valor da visita inválido")
            BigDecimal price,
            PaymentStatus paymentStatus,
            /** Quando true, salva mesmo que o horário conflite com outro cuidado. */
            Boolean allowConflict,
            /** Recorrência (somente na criação): dias da semana em que a visita se repete. */
            List<DayOfWeek> repeatWeekdays,
            /** Recorrência (somente na criação): última data da série. */
            LocalDate repeatUntil
    ) {}

    public record StatusPatchRequest(
            AppointmentStatus status,
            Boolean checklistFed,
            Boolean checklistWalked,
            Boolean checklistAffection,
            PaymentStatus paymentStatus
    ) {}

    public record Response(
            Long id,
            Long petId,
            String petName,
            PetSpecies petSpecies,
            String petRegion,
            String pickupAddress,
            String petAddressComplement,
            String petAccessNotes,
            String petMedications,
            String petTutorName,
            String petTutorPhone,
            String petAvatarColor,
            LocalDate serviceDate,
            LocalTime startTime,
            LocalTime endTime,
            ServiceType serviceType,
            String serviceTypeLabel,
            AppointmentStatus status,
            String statusLabel,
            boolean checklistFed,
            boolean checklistWalked,
            boolean checklistAffection,
            String notes,
            String reportNotes,
            BigDecimal price,
            PaymentStatus paymentStatus,
            String paymentStatusLabel,
            String seriesId,
            LocalDateTime startedAt,
            LocalDateTime finishedAt,
            String updatedBy
    ) {
        public static Response fromEntity(CareAppointment appointment) {
            var pet = appointment.getPet();
            return new Response(
                    appointment.getId(),
                    pet.getId(),
                    pet.getName(),
                    pet.getSpecies(),
                    pet.getRegion(),
                    pet.getPickupAddress(),
                    pet.getAddressComplement(),
                    pet.getAccessNotes(),
                    pet.getMedications(),
                    pet.getTutorName(),
                    pet.getTutorPhone(),
                    pet.getAvatarColor(),
                    appointment.getServiceDate(),
                    appointment.getStartTime(),
                    appointment.getEndTime(),
                    appointment.getServiceType(),
                    appointment.getServiceType().getLabel(),
                    appointment.getStatus(),
                    appointment.getStatus().getLabel(),
                    appointment.isChecklistFed(),
                    appointment.isChecklistWalked(),
                    appointment.isChecklistAffection(),
                    appointment.getNotes(),
                    appointment.getReportNotes(),
                    appointment.getPrice(),
                    appointment.getPaymentStatus(),
                    appointment.getPaymentStatus().getLabel(),
                    appointment.getSeriesId(),
                    appointment.getStartedAt(),
                    appointment.getFinishedAt(),
                    appointment.getUpdatedBy()
            );
        }
    }
}
