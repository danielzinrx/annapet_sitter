package br.com.annapetsitter.panel.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "pets")
public class Pet {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private PetSpecies species = PetSpecies.CACHORRO;

    @Column(length = 100)
    private String breed;

    @Column(name = "age_text", length = 50)
    private String ageText;

    @Column(name = "weight_kg", precision = 5, scale = 2)
    private BigDecimal weightKg;

    @Column(length = 20)
    private String sex;

    @Column(nullable = false)
    private boolean neutered = false;

    @Column(name = "tutor_name", nullable = false, length = 120)
    private String tutorName;

    @Column(name = "tutor_phone", nullable = false, length = 40)
    private String tutorPhone;

    @Column(name = "emergency_contact", length = 120)
    private String emergencyContact;

    @Column(nullable = false, length = 80)
    private String region;

    @Column(name = "pickup_address", nullable = false, length = 255)
    private String pickupAddress;

    @Column(name = "address_complement", length = 120)
    private String addressComplement;

    @Column(name = "access_notes", length = 255)
    private String accessNotes;

    @Column(name = "feeding_notes", columnDefinition = "TEXT")
    private String feedingNotes;

    @Column(columnDefinition = "TEXT")
    private String medications;

    @Column(name = "walk_notes", columnDefinition = "TEXT")
    private String walkNotes;

    @Column(name = "personality_notes", columnDefinition = "TEXT")
    private String personalityNotes;

    @Column(name = "vet_info", length = 255)
    private String vetInfo;

    @Column(name = "vaccine_notes", columnDefinition = "TEXT")
    private String vaccineNotes;

    @Column(name = "default_price", precision = 8, scale = 2)
    private BigDecimal defaultPrice;

    @Column(name = "avatar_color", nullable = false, length = 20)
    private String avatarColor = "#C6976A";

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public PetSpecies getSpecies() {
        return species;
    }

    public void setSpecies(PetSpecies species) {
        this.species = species;
    }

    public String getBreed() {
        return breed;
    }

    public void setBreed(String breed) {
        this.breed = breed;
    }

    public String getAgeText() {
        return ageText;
    }

    public void setAgeText(String ageText) {
        this.ageText = ageText;
    }

    public BigDecimal getWeightKg() {
        return weightKg;
    }

    public void setWeightKg(BigDecimal weightKg) {
        this.weightKg = weightKg;
    }

    public String getSex() {
        return sex;
    }

    public void setSex(String sex) {
        this.sex = sex;
    }

    public boolean isNeutered() {
        return neutered;
    }

    public void setNeutered(boolean neutered) {
        this.neutered = neutered;
    }

    public String getTutorName() {
        return tutorName;
    }

    public void setTutorName(String tutorName) {
        this.tutorName = tutorName;
    }

    public String getTutorPhone() {
        return tutorPhone;
    }

    public void setTutorPhone(String tutorPhone) {
        this.tutorPhone = tutorPhone;
    }

    public String getEmergencyContact() {
        return emergencyContact;
    }

    public void setEmergencyContact(String emergencyContact) {
        this.emergencyContact = emergencyContact;
    }

    public String getRegion() {
        return region;
    }

    public void setRegion(String region) {
        this.region = region;
    }

    public String getPickupAddress() {
        return pickupAddress;
    }

    public void setPickupAddress(String pickupAddress) {
        this.pickupAddress = pickupAddress;
    }

    public String getAddressComplement() {
        return addressComplement;
    }

    public void setAddressComplement(String addressComplement) {
        this.addressComplement = addressComplement;
    }

    public String getAccessNotes() {
        return accessNotes;
    }

    public void setAccessNotes(String accessNotes) {
        this.accessNotes = accessNotes;
    }

    public String getFeedingNotes() {
        return feedingNotes;
    }

    public void setFeedingNotes(String feedingNotes) {
        this.feedingNotes = feedingNotes;
    }

    public String getMedications() {
        return medications;
    }

    public void setMedications(String medications) {
        this.medications = medications;
    }

    public String getWalkNotes() {
        return walkNotes;
    }

    public void setWalkNotes(String walkNotes) {
        this.walkNotes = walkNotes;
    }

    public String getPersonalityNotes() {
        return personalityNotes;
    }

    public void setPersonalityNotes(String personalityNotes) {
        this.personalityNotes = personalityNotes;
    }

    public String getVetInfo() {
        return vetInfo;
    }

    public void setVetInfo(String vetInfo) {
        this.vetInfo = vetInfo;
    }

    public String getVaccineNotes() {
        return vaccineNotes;
    }

    public void setVaccineNotes(String vaccineNotes) {
        this.vaccineNotes = vaccineNotes;
    }

    public BigDecimal getDefaultPrice() {
        return defaultPrice;
    }

    public void setDefaultPrice(BigDecimal defaultPrice) {
        this.defaultPrice = defaultPrice;
    }

    public String getAvatarColor() {
        return avatarColor;
    }

    public void setAvatarColor(String avatarColor) {
        this.avatarColor = avatarColor;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }
}

