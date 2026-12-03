package br.com.annapetsitter.panel.dto;

import br.com.annapetsitter.panel.model.AppointmentStatus;
import br.com.annapetsitter.panel.model.CareAppointment;
import br.com.annapetsitter.panel.model.PetSpecies;
import br.com.annapetsitter.panel.model.ServiceType;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.time.LocalTime;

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
            String notes
    ) {}

    public record StatusPatchRequest(
            AppointmentStatus status,
            Boolean checklistFed,
            Boolean checklistWalked,
            Boolean checklistAffection
    ) {}

    public record Response(
            Long id,
            Long petId,
            String petName,
            PetSpecies petSpecies,
            String petRegion,
            String pickupAddress,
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
            String updatedBy
    ) {
        public static Response fromEntity(CareAppointment appointment) {
            return new Response(
                    appointment.getId(),
                    appointment.getPet().getId(),
                    appointment.getPet().getName(),
                    appointment.getPet().getSpecies(),
                    appointment.getPet().getRegion(),
                    appointment.getPet().getPickupAddress(),
                    appointment.getPet().getAvatarColor(),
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
                    appointment.getUpdatedBy()
            );
        }
    }
}

