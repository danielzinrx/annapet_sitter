package br.com.annapetsitter.panel.dto;

import java.math.BigDecimal;
import java.util.List;

public class FinanceDto {

    public record PetLine(
            Long petId,
            String petName,
            long visits,
            BigDecimal total,
            BigDecimal paid,
            BigDecimal pending
    ) {}

    public record Summary(
            int year,
            int month,
            long visits,
            BigDecimal total,
            BigDecimal paid,
            BigDecimal pending,
            List<PetLine> pets
    ) {}
}
