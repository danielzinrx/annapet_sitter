-- Schema inicial do sistema Anna Pet Sitter
CREATE TABLE IF NOT EXISTS app_users (
    id BIGSERIAL PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    display_name VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('ADMIN', 'PET_SITTER')),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pets (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    species VARCHAR(30) NOT NULL,
    breed VARCHAR(100),
    age_text VARCHAR(50),
    weight_kg NUMERIC(5, 2),
    sex VARCHAR(20),
    neutered BOOLEAN NOT NULL DEFAULT FALSE,
    tutor_name VARCHAR(120) NOT NULL,
    tutor_phone VARCHAR(40) NOT NULL,
    emergency_contact VARCHAR(120),
    region VARCHAR(80) NOT NULL,
    pickup_address VARCHAR(255) NOT NULL,
    address_complement VARCHAR(120),
    access_notes VARCHAR(255),
    feeding_notes TEXT,
    medications TEXT,
    walk_notes TEXT,
    personality_notes TEXT,
    vet_info VARCHAR(255),
    avatar_color VARCHAR(20) NOT NULL DEFAULT '#C6976A',
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_pets_active_name ON pets (active, name);
CREATE INDEX IF NOT EXISTS idx_pets_region ON pets (region);

CREATE TABLE IF NOT EXISTS care_appointments (
    id BIGSERIAL PRIMARY KEY,
    pet_id BIGINT NOT NULL REFERENCES pets (id) ON DELETE CASCADE,
    service_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME,
    service_type VARCHAR(40) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'AGENDADO',
    checklist_fed BOOLEAN NOT NULL DEFAULT FALSE,
    checklist_walked BOOLEAN NOT NULL DEFAULT FALSE,
    checklist_affection BOOLEAN NOT NULL DEFAULT FALSE,
    notes TEXT,
    updated_by VARCHAR(50),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_appointments_date ON care_appointments (service_date);
CREATE INDEX IF NOT EXISTS idx_appointments_pet ON care_appointments (pet_id);

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGSERIAL PRIMARY KEY,
    actor_username VARCHAR(50) NOT NULL,
    action VARCHAR(30) NOT NULL,
    entity_type VARCHAR(30) NOT NULL,
    entity_id BIGINT,
    summary VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs (created_at DESC);

