package br.com.annapetsitter.panel.model;

public enum ServiceType {
    VISITA_PERSONALIZADA("Visita personalizada"),
    PASSEIO("Passeio e brincadeira"),
    ALIMENTACAO("Alimentação e troca de água"),
    CARINHO_COMPANHIA("Carinho e companhia"),
    MEDICACAO("Medicação / Cuidado especial");

    private final String label;

    ServiceType(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}

