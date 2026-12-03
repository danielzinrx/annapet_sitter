package br.com.annapetsitter.panel.controller;

import br.com.annapetsitter.panel.dto.PetDto;
import br.com.annapetsitter.panel.service.PetService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/pets")
public class PetRestController {

    private final PetService petService;

    public PetRestController(PetService petService) {
        this.petService = petService;
    }

    @GetMapping
    public List<PetDto.Response> list(
            @RequestParam(required = false) String region,
            @RequestParam(required = false) String q
    ) {
        return petService.listActive(region, q);
    }

    @GetMapping("/{id}")
    public PetDto.Response getById(@PathVariable Long id) {
        return petService.getById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PetDto.Response create(@Valid @RequestBody PetDto.Request request, Authentication authentication) {
        return petService.create(request, authentication.getName());
    }

    @PutMapping("/{id}")
    public PetDto.Response update(
            @PathVariable Long id,
            @Valid @RequestBody PetDto.Request request,
            Authentication authentication
    ) {
        return petService.update(id, request, authentication.getName());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, Authentication authentication) {
        petService.delete(id, authentication.getName());
    }
}

