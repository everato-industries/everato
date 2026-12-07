-- Migration 015: Prize-winning features (Seat Locking, Dynamic Surge Pricing,
-- Attendee Matchmaking, Live Q&A, Booth Passport, Verifiable Certificates, Stake-to-RSVP Escrow)

-- 1. Add Dynamic Surge Pricing & Stake-to-RSVP columns on events
ALTER TABLE events
ADD COLUMN IF NOT EXISTS surge_enabled BOOLEAN NOT NULL DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS surge_multiplier NUMERIC(4,2) NOT NULL DEFAULT 1.00,
ADD COLUMN IF NOT EXISTS stake_amount NUMERIC(10,2) NOT NULL DEFAULT 0.00;

-- 2. Real-Time Seat Locking
CREATE TABLE IF NOT EXISTS seat_locks (
    id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id        UUID        NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    ticket_type_id  UUID        REFERENCES ticket_types(id) ON DELETE SET NULL,
    seat_label      TEXT        NOT NULL,
    user_id         UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status          TEXT        NOT NULL DEFAULT 'LOCKED', -- LOCKED, BOOKED
    expires_at      TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (event_id, seat_label)
);

CREATE INDEX IF NOT EXISTS idx_seat_locks_event ON seat_locks(event_id);
CREATE INDEX IF NOT EXISTS idx_seat_locks_expires ON seat_locks(expires_at);

-- 3. Attendee Matchmaking Profiles
CREATE TABLE IF NOT EXISTS attendee_profiles (
    user_id     UUID        PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    bio         TEXT        NOT NULL DEFAULT '',
    skills      TEXT[]      NOT NULL DEFAULT '{}',
    interests   TEXT[]      NOT NULL DEFAULT '{}',
    looking_for TEXT        NOT NULL DEFAULT '',
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. Live Pulse: Session Q&A
CREATE TABLE IF NOT EXISTS event_questions (
    id          UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id    UUID        NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    author_name TEXT        NOT NULL,
    question    TEXT        NOT NULL,
    upvotes     INT         NOT NULL DEFAULT 0,
    is_answered BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_event_questions_event ON event_questions(event_id);

CREATE TABLE IF NOT EXISTS event_question_upvotes (
    question_id UUID NOT NULL REFERENCES event_questions(id) ON DELETE CASCADE,
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (question_id, user_id)
);

-- 5. Gamified Booth Passport & Leaderboard
CREATE TABLE IF NOT EXISTS event_booths (
    id          UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id    UUID        NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    name        TEXT        NOT NULL,
    description TEXT        NOT NULL DEFAULT '',
    points      INT         NOT NULL DEFAULT 10,
    qr_token    TEXT        NOT NULL UNIQUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_event_booths_event ON event_booths(event_id);

CREATE TABLE IF NOT EXISTS booth_visits (
    id            UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    booth_id      UUID        NOT NULL REFERENCES event_booths(id) ON DELETE CASCADE,
    event_id      UUID        NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id       UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    points_earned INT         NOT NULL DEFAULT 10,
    visited_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (booth_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_booth_visits_event_user ON booth_visits(event_id, user_id);

-- 6. Verifiable Proof-of-Attendance Certificates
CREATE TABLE IF NOT EXISTS certificates (
    id            UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    cert_code     TEXT        NOT NULL UNIQUE,
    ticket_id     UUID        NOT NULL UNIQUE REFERENCES tickets(id) ON DELETE CASCADE,
    event_id      UUID        NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id       UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    attendee_name TEXT        NOT NULL,
    event_title   TEXT        NOT NULL,
    signature     TEXT        NOT NULL,
    issued_at     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_certificates_code ON certificates(cert_code);
CREATE INDEX IF NOT EXISTS idx_certificates_user ON certificates(user_id);

-- 7. Stake-to-RSVP Escrow (Anti-No-Show Auto-Refund)
CREATE TABLE IF NOT EXISTS stake_escrows (
    id          UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_id  UUID          NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
    event_id    UUID          NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id     UUID          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount      NUMERIC(10,2) NOT NULL,
    status      TEXT          NOT NULL DEFAULT 'HELD', -- HELD, REFUNDED, FORFEITED
    refund_ref  TEXT,
    refunded_at TIMESTAMPTZ,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_stake_escrows_user ON stake_escrows(user_id);
CREATE INDEX IF NOT EXISTS idx_stake_escrows_event ON stake_escrows(event_id);
