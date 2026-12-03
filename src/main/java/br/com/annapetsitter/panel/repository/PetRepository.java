package br.com.annapetsitter.panel.repository;

import br.com.annapetsitter.panel.model.Pet;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PetRepository extends JpaRepository<Pet, Long> {
    List<Pet> findAllByActiveTrueOrderByNameAsc();

    List<Pet> findAllByActiveTrueAndRegionIgnoreCaseOrderByNameAsc(String region);

    Optional<Pet> findByIdAndActiveTrue(Long id);
}

