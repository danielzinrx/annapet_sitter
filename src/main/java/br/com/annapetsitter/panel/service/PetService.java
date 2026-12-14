package br.com.annapetsitter.panel.service;

import br.com.annapetsitter.panel.dto.PetDto;
import br.com.annapetsitter.panel.model.Pet;
import br.com.annapetsitter.panel.repository.PetRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PetService {

    private final PetRepository petRepository;
    private final AuditLogService auditLogService;

    public PetService(PetRepository petRepository, AuditLogService auditLogService) {
        this.petRepository = petRepository;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public List<PetDto.Response> listActive(String region, String query) {
        List<Pet> pets = (region != null && !region.isBlank() && !"TODAS".equalsIgnoreCase(region))
                ? petRepository.findAllByActiveTrueAndRegionIgnoreCaseOrderByNameAsc(region.trim())
                : petRepository.findAllByActiveTrueOrderByNameAsc();

        String normalizedQuery = query == null ? "" : query.trim().toLowerCase();
        return pets.stream()
                .filter(pet -> normalizedQuery.isEmpty() || matchesQuery(pet, normalizedQuery))
                .map(PetDto.Response::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public PetDto.Response getById(Long id) {
        return PetDto.Response.fromEntity(findActivePet(id));
    }

    @Transactional
    public PetDto.Response create(PetDto.Request request, String actorUsername) {
        Pet pet = new Pet();
        applyFields(pet, request);
        Pet saved = petRepository.save(pet);

        auditLogService.record(
                actorUsername,
                "CREATE",
                "PET",
                saved.getId(),
                "Cadastrou o pet " + saved.getName() + " (" + saved.getRegion() + ")"
        );
        return PetDto.Response.fromEntity(saved);
    }

    @Transactional
    public PetDto.Response update(Long id, PetDto.Request request, String actorUsername) {
        Pet pet = findActivePet(id);
        applyFields(pet, request);
        Pet saved = petRepository.save(pet);

        auditLogService.record(
                actorUsername,
                "UPDATE",
                "PET",
                saved.getId(),
                "Atualizou cadastro do pet " + saved.getName()
        );
        return PetDto.Response.fromEntity(saved);
    }

    @Transactional
    public void delete(Long id, String actorUsername) {
        Pet pet = findActivePet(id);
        pet.setActive(false);
        petRepository.save(pet);

        auditLogService.record(
                actorUsername,
                "DELETE",
                "PET",
                pet.getId(),
                "Removeu o pet " + pet.getName() + " da lista ativa"
        );
    }

    public Pet findActivePet(Long id) {
        return petRepository.findByIdAndActiveTrue(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Pet não encontrado"));
    }

    private void applyFields(Pet pet, PetDto.Request request) {
        pet.setName(request.name().trim());
        pet.setSpecies(request.species());
        pet.setBreed(trimToNull(request.breed()));
        pet.setAgeText(trimToNull(request.ageText()));
        pet.setWeightKg(request.weightKg());
        pet.setSex(trimToNull(request.sex()));
        pet.setNeutered(request.neutered());
        pet.setTutorName(request.tutorName().trim());
        pet.setTutorPhone(request.tutorPhone().trim());
        pet.setEmergencyContact(trimToNull(request.emergencyContact()));
        pet.setRegion(request.region().trim());
        pet.setPickupAddress(request.pickupAddress().trim());
        pet.setAddressComplement(trimToNull(request.addressComplement()));
        pet.setAccessNotes(trimToNull(request.accessNotes()));
        pet.setFeedingNotes(trimToNull(request.feedingNotes()));
        pet.setMedications(trimToNull(request.medications()));
        pet.setWalkNotes(trimToNull(request.walkNotes()));
        pet.setPersonalityNotes(trimToNull(request.personalityNotes()));
        pet.setVetInfo(trimToNull(request.vetInfo()));
        pet.setVaccineNotes(trimToNull(request.vaccineNotes()));
        pet.setDefaultPrice(request.defaultPrice());
        String color = trimToNull(request.avatarColor());
        pet.setAvatarColor(color != null ? color : "#C6976A");
    }

    private boolean matchesQuery(Pet pet, String query) {
        return containsIgnoreCase(pet.getName(), query)
                || containsIgnoreCase(pet.getBreed(), query)
                || containsIgnoreCase(pet.getTutorName(), query)
                || containsIgnoreCase(pet.getPickupAddress(), query)
                || containsIgnoreCase(pet.getRegion(), query);
    }

    private boolean containsIgnoreCase(String value, String query) {
        return value != null && value.toLowerCase().contains(query);
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}

