package br.com.annapetsitter.panel.dto;

import br.com.annapetsitter.panel.model.Pet;
import br.com.annapetsitter.panel.model.PetSpecies;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public class PetDto {

    public record Request(
            @NotBlank(message = "Nome do pet é obrigatório")
            String name,
            @NotNull(message = "Espécie é obrigatória")
            PetSpecies species,
            String breed,
            String ageText,
            BigDecimal weightKg,
            String sex,
            boolean neutered,
            @NotBlank(message = "Nome do tutor é obrigatório")
            String tutorName,
            @NotBlank(message = "Telefone do tutor é obrigatório")
            String tutorPhone,
            String emergencyContact,
            @NotBlank(message = "Região é obrigatória")
            String region,
            @NotBlank(message = "Endereço de busca/visita é obrigatório")
            String pickupAddress,
            String addressComplement,
            String accessNotes,
            String feedingNotes,
            String medications,
            String walkNotes,
            String personalityNotes,
            String vetInfo,
            String avatarColor
    ) {}

    public record Response(
            Long id,
            String name,
            PetSpecies species,
            String speciesLabel,
            String breed,
            String ageText,
            BigDecimal weightKg,
            String sex,
            boolean neutered,
            String tutorName,
            String tutorPhone,
            String emergencyContact,
            String region,
            String pickupAddress,
            String addressComplement,
            String accessNotes,
            String feedingNotes,
            String medications,
            String walkNotes,
            String personalityNotes,
            String vetInfo,
            String avatarColor,
            LocalDateTime updatedAt
    ) {
        public static Response fromEntity(Pet pet) {
            return new Response(
                    pet.getId(),
                    pet.getName(),
                    pet.getSpecies(),
                    pet.getSpecies().getLabel(),
                    pet.getBreed(),
                    pet.getAgeText(),
                    pet.getWeightKg(),
                    pet.getSex(),
                    pet.isNeutered(),
                    pet.getTutorName(),
                    pet.getTutorPhone(),
                    pet.getEmergencyContact(),
                    pet.getRegion(),
                    pet.getPickupAddress(),
                    pet.getAddressComplement(),
                    pet.getAccessNotes(),
                    pet.getFeedingNotes(),
                    pet.getMedications(),
                    pet.getWalkNotes(),
                    pet.getPersonalityNotes(),
                    pet.getVetInfo(),
                    pet.getAvatarColor(),
                    pet.getUpdatedAt()
            );
        }
    }
}

