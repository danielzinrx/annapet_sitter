-- Preço padrão e vacinas por pet
ALTER TABLE pets ADD COLUMN IF NOT EXISTS default_price NUMERIC(8, 2);
ALTER TABLE pets ADD COLUMN IF NOT EXISTS vaccine_notes TEXT;

-- Recorrência, financeiro e registro real de execução por agendamento
ALTER TABLE care_appointments ADD COLUMN IF NOT EXISTS price NUMERIC(8, 2);
ALTER TABLE care_appointments ADD COLUMN IF NOT EXISTS payment_status VARCHAR(20) NOT NULL DEFAULT 'PENDENTE';
ALTER TABLE care_appointments ADD COLUMN IF NOT EXISTS series_id VARCHAR(36);
ALTER TABLE care_appointments ADD COLUMN IF NOT EXISTS started_at TIMESTAMP;
ALTER TABLE care_appointments ADD COLUMN IF NOT EXISTS finished_at TIMESTAMP;
ALTER TABLE care_appointments ADD COLUMN IF NOT EXISTS report_notes TEXT;

CREATE INDEX IF NOT EXISTS idx_appointments_series ON care_appointments (series_id);
