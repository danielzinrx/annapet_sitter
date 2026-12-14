package br.com.annapetsitter.panel.controller;

import br.com.annapetsitter.panel.dto.AppointmentDto;
import br.com.annapetsitter.panel.service.AppointmentService;
import jakarta.validation.Valid;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentRestController {

    private final AppointmentService appointmentService;

    public AppointmentRestController(AppointmentService appointmentService) {
        this.appointmentService = appointmentService;
    }

    @GetMapping
    public List<AppointmentDto.Response> listByMonth(
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month
    ) {
        LocalDate now = LocalDate.now();
        int targetYear = year != null ? year : now.getYear();
        int targetMonth = month != null ? month : now.getMonthValue();
        return appointmentService.listByMonth(targetYear, targetMonth);
    }

    @GetMapping("/day")
    public List<AppointmentDto.Response> listByDay(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return appointmentService.listByDay(date);
    }

    @GetMapping("/pet/{petId}")
    public List<AppointmentDto.Response> listByPet(@PathVariable Long petId) {
        return appointmentService.listByPet(petId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AppointmentDto.Response create(
            @Valid @RequestBody AppointmentDto.Request request,
            Authentication authentication
    ) {
        return appointmentService.create(request, authentication.getName());
    }

    @PutMapping("/{id}")
    public AppointmentDto.Response update(
            @PathVariable Long id,
            @Valid @RequestBody AppointmentDto.Request request,
            Authentication authentication
    ) {
        return appointmentService.update(id, request, authentication.getName());
    }

    @PatchMapping("/{id}/status")
    public AppointmentDto.Response patchStatus(
            @PathVariable Long id,
            @RequestBody AppointmentDto.StatusPatchRequest request,
            Authentication authentication
    ) {
        return appointmentService.patchStatus(id, request, authentication.getName());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @PathVariable Long id,
            @RequestParam(defaultValue = "single") String scope,
            Authentication authentication
    ) {
        appointmentService.delete(id, "series".equalsIgnoreCase(scope), authentication.getName());
    }
}

