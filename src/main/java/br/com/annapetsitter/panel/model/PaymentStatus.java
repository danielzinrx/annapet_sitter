package br.com.annapetsitter.panel.model;

public enum PaymentStatus {
    PENDENTE("Pendente"),
    PAGO("Pago");

    private final String label;

    PaymentStatus(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
