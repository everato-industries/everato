-- Prize-Winning Features SQLC Queries

-- ─── Seat Locking ────────────────────────────────────────────────────────────

-- name: DeleteExpiredSeatLocks :exec
DELETE FROM seat_locks
WHERE event_id = $1 AND status = 'LOCKED' AND expires_at < CURRENT_TIMESTAMP;

-- name: GetEventSeatLocks :many
SELECT * FROM seat_locks
WHERE event_id = $1
  AND (status = 'BOOKED' OR expires_at >= CURRENT_TIMESTAMP)
ORDER BY seat_label ASC;

-- name: UpsertSeatLock :one
INSERT INTO seat_locks (
    id, event_id, ticket_type_id, seat_label, user_id, status, expires_at
) VALUES (
    $1, $2, $3, $4, $5, 'LOCKED', $6
)
ON CONFLICT (event_id, seat_label) DO UPDATE
SET user_id = EXCLUDED.user_id,
    ticket_type_id = EXCLUDED.ticket_type_id,
    expires_at = EXCLUDED.expires_at,
    status = 'LOCKED'
WHERE seat_locks.status = 'LOCKED'
  AND (seat_locks.expires_at < CURRENT_TIMESTAMP OR seat_locks.user_id = EXCLUDED.user_id)
RETURNING *;

-- name: ReleaseSeatLock :exec
DELETE FROM seat_locks
WHERE event_id = $1 AND seat_label = $2 AND user_id = $3 AND status = 'LOCKED';

-- name: MarkSeatBooked :exec
UPDATE seat_locks
SET status = 'BOOKED', expires_at = CURRENT_TIMESTAMP + INTERVAL '100 years'
WHERE event_id = $1 AND seat_label = $2 AND user_id = $3;

-- ─── Dynamic Surge Pricing ───────────────────────────────────────────────────

-- name: GetRecentBookingCountForEvent :one
SELECT COUNT(*) AS count
FROM bookings
WHERE event_id = $1
  AND created_at >= CURRENT_TIMESTAMP - INTERVAL '1 hour'
  AND deleted_at IS NULL;

-- name: UpdateEventSurgeMultiplier :one
UPDATE events
SET surge_multiplier = $2,
    updated_at = CURRENT_TIMESTAMP
WHERE id = $1 AND deleted_at IS NULL
RETURNING id, surge_enabled, surge_multiplier, total_seats, available_seats;

-- ─── Attendee Matchmaking ────────────────────────────────────────────────────

-- name: UpsertAttendeeProfile :one
INSERT INTO attendee_profiles (user_id, bio, skills, interests, looking_for, updated_at)
VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
ON CONFLICT (user_id) DO UPDATE
SET bio = EXCLUDED.bio,
    skills = EXCLUDED.skills,
    interests = EXCLUDED.interests,
    looking_for = EXCLUDED.looking_for,
    updated_at = CURRENT_TIMESTAMP
RETURNING *;

-- name: GetAttendeeProfile :one
SELECT * FROM attendee_profiles
WHERE user_id = $1;

-- name: GetEventAttendeesWithProfiles :many
SELECT DISTINCT
    u.id AS user_id,
    u.first_name,
    u.last_name,
    u.email,
    COALESCE(ap.bio, '') AS bio,
    COALESCE(ap.skills, '{}') AS skills,
    COALESCE(ap.interests, '{}') AS interests,
    COALESCE(ap.looking_for, '') AS looking_for
FROM bookings b
JOIN users u ON u.id = b.user_id
LEFT JOIN attendee_profiles ap ON ap.user_id = u.id
WHERE b.event_id = $1
  AND b.deleted_at IS NULL;

-- ─── Live Q&A ────────────────────────────────────────────────────────────────

-- name: CreateEventQuestion :one
INSERT INTO event_questions (id, event_id, user_id, author_name, question)
VALUES ($1, $2, $3, $4, $5)
RETURNING *;

-- name: GetEventQuestions :many
SELECT * FROM event_questions
WHERE event_id = $1
ORDER BY upvotes DESC, created_at DESC;

-- name: AddQuestionUpvote :exec
INSERT INTO event_question_upvotes (question_id, user_id)
VALUES ($1, $2);

-- name: IncrementQuestionUpvoteCount :one
UPDATE event_questions
SET upvotes = upvotes + 1
WHERE id = $1
RETURNING *;

-- name: MarkQuestionAnswered :one
UPDATE event_questions
SET is_answered = TRUE
WHERE id = $1
RETURNING *;

-- ─── Gamified Booth Passport ─────────────────────────────────────────────────

-- name: CreateEventBooth :one
INSERT INTO event_booths (id, event_id, name, description, points, qr_token)
VALUES ($1, $2, $3, $4, $5, $6)
RETURNING *;

-- name: GetEventBooths :many
SELECT * FROM event_booths
WHERE event_id = $1
ORDER BY created_at ASC;

-- name: GetBoothByQRToken :one
SELECT * FROM event_booths
WHERE qr_token = $1;

-- name: RecordBoothVisit :one
INSERT INTO booth_visits (id, booth_id, event_id, user_id, points_earned)
VALUES ($1, $2, $3, $4, $5)
RETURNING *;

-- name: GetEventLeaderboard :many
SELECT
    u.id AS user_id,
    u.first_name,
    u.last_name,
    SUM(bv.points_earned)::INT AS total_points,
    COUNT(bv.id)::INT AS booths_visited
FROM booth_visits bv
JOIN users u ON u.id = bv.user_id
WHERE bv.event_id = $1
GROUP BY u.id, u.first_name, u.last_name
ORDER BY total_points DESC, booths_visited DESC
LIMIT 20;

-- ─── Verifiable Certificates ─────────────────────────────────────────────────

-- name: CreateCertificate :one
INSERT INTO certificates (
    id, cert_code, ticket_id, event_id, user_id, attendee_name, event_title, signature
) VALUES (
    $1, $2, $3, $4, $5, $6, $7, $8
)
ON CONFLICT (ticket_id) DO UPDATE
SET cert_code = certificates.cert_code
RETURNING *;

-- name: GetCertificateByCode :one
SELECT * FROM certificates
WHERE cert_code = $1;

-- name: GetUserCertificates :many
SELECT * FROM certificates
WHERE user_id = $1
ORDER BY issued_at DESC;

-- name: GetTicketDetailsForCert :one
SELECT
    t.id AS ticket_id,
    t.is_checked_in,
    b.id AS booking_id,
    b.user_id,
    b.event_id,
    u.first_name,
    u.last_name,
    e.title AS event_title
FROM tickets t
JOIN bookings b ON b.id = t.booking_id
JOIN users u ON u.id = b.user_id
JOIN events e ON e.id = b.event_id
WHERE t.id = $1 AND t.deleted_at IS NULL;

-- ─── Stake-to-RSVP Escrow ────────────────────────────────────────────────────

-- name: CreateStakeEscrow :one
INSERT INTO stake_escrows (id, booking_id, event_id, user_id, amount, status)
VALUES ($1, $2, $3, $4, $5, 'HELD')
ON CONFLICT (booking_id) DO NOTHING
RETURNING *;

-- name: RefundStakeByBookingID :one
UPDATE stake_escrows
SET status = 'REFUNDED',
    refund_ref = $2,
    refunded_at = CURRENT_TIMESTAMP
WHERE booking_id = $1 AND status = 'HELD'
RETURNING *;

-- name: GetUserStakes :many
SELECT se.*, e.title AS event_title, e.slug AS event_slug
FROM stake_escrows se
JOIN events e ON e.id = se.event_id
WHERE se.user_id = $1
ORDER BY se.created_at DESC;

-- ─── Offline Check-in Manifest ───────────────────────────────────────────────

-- name: GetTicketAttendeeInfo :one
SELECT
    t.id AS ticket_id,
    t.ticket_number,
    b.event_id,
    u.first_name,
    u.last_name,
    u.email
FROM tickets t
JOIN bookings b ON b.id = t.booking_id
JOIN users u ON u.id = b.user_id
WHERE t.id = $1 AND t.deleted_at IS NULL
LIMIT 1;

-- name: GetEventTicketsForOfflineManifest :many
SELECT
    t.id AS ticket_id,
    t.ticket_number,
    t.qr_code_data,
    t.is_checked_in,
    b.user_id,
    u.first_name,
    u.last_name,
    u.email
FROM tickets t
JOIN bookings b ON b.id = t.booking_id
JOIN users u ON u.id = b.user_id
WHERE b.event_id = $1
  AND t.deleted_at IS NULL
  AND b.deleted_at IS NULL;
