package br.com.annapetsitter.panel.dto;

import br.com.annapetsitter.panel.model.Pet;
import br.com.annapetsitter.panel.model.PetSpecies;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public class PetDto {

    public record Request(
            @NotBlank(message = "Nome do pet é obrigatório")
            @Size(max = 100, message = "Nome do pet deve ter no máximo 100 caracteres")
            String name,
            @NotNull(message = "Espécie é obrigatória")
            PetSpecies species,
            @Size(max = 100, message = "Raça deve ter no máximo 100 caracteres")
            String breed,
            @Size(max = 50, message = "Idade deve ter no máximo 50 caracteres")
            String ageText,
            @DecimalMin(value = "0.0", message = "Peso não pode ser negativo")
            @DecimalMax(value = "999.99", message = "Peso inválido")
            BigDecimal weightKg,
            @Size(max = 20, message = "Sexo inválido")
            String sex,
            boolean neutered,
            @NotBlank(message = "Nome do tutor é obrigatório")
            @Size(max = 120, message = "Nome do tutor deve ter no máximo 120 caracteres")
            String tutorName,
            @NotBlank(message = "Telefone do tutor é obrigatório")
            @Size(max = 40, message = "Telefone deve ter no máximo 40 caracteres")
            String tutorPhone,
            @Size(max = 120, message = "Contato de emergência deve ter no máximo 120 caracteres")
            String emergencyContact,
            @NotBlank(message = "Região é obrigatória")
            @Size(max = 80, message = "Região deve ter no máximo 80 caracteres")
            String region,
            @NotBlank(message = "Endereço de busca/visita é obrigatório")
            @Size(max = 255, message = "Endereço deve ter no máximo 255 caracteres")
            String pickupAddress,
            @Size(max = 120, message = "Complemento deve ter no máximo 120 caracteres")
            String addressComplement,
            @Size(max = 255, message = "Acesso deve ter no máximo 255 caracteres")
            String accessNotes,
            String feedingNotes,
            String medications,
            String walkNotes,
            String personalityNotes,
            @Size(max = 255, message = "Veterinário deve ter no máximo 255 caracteres")
            String vetInfo,
            String vaccineNotes,
            @DecimalMin(value = "0.0", message = "Valor da visita não pode ser negativo")
            @DecimalMax(value = "99999.99", message = "Valor da visita inválido")
            BigDecimal defaultPrice,
            @Size(max = 20, message = "Cor inválida")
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
            String vaccineNotes,
            BigDecimal defaultPrice,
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
                    pet.getVaccineNotes(),
                    pet.getDefaultPrice(),
                    pet.getAvatarColor(),
                    pet.getUpdatedAt()
            );
        }
    }
}
