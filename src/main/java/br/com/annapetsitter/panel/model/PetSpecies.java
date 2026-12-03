package br.com.annapetsitter.panel.model;

public enum PetSpecies {
    CACHORRO("Cachorro"),
    GATO("Gato"),
    OUTRO("Outro");

    private final String label;

    PetSpecies(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}

