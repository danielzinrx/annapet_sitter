package br.com.annapetsitter.panel.controller;

import br.com.annapetsitter.panel.dto.FinanceDto;
import br.com.annapetsitter.panel.service.FinanceService;
import java.time.LocalDate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/finance")
public class FinanceRestController {

    private final FinanceService financeService;

    public FinanceRestController(FinanceService financeService) {
        this.financeService = financeService;
    }

    @GetMapping("/summary")
    public FinanceDto.Summary summary(
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month
    ) {
        LocalDate now = LocalDate.now();
        return financeService.summarize(
                year != null ? year : now.getYear(),
                month != null ? month : now.getMonthValue());
    }
}
