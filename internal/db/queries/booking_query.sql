-- Booking Operations

-- name: CreateBooking :one
INSERT INTO bookings (
    id,
    user_id,
    event_id,
    total_amount,
    status,
    coupon_code,
    discount_amount,
    final_amount,
    created_at,
    updated_at
) VALUES (
    $1,  -- id
    $2,  -- user_id
    $3,  -- event_id
    $4,  -- total_amount
    $5,  -- status
    $6,  -- coupon_code
    $7,  -- discount_amount
    $8,  -- final_amount
    CURRENT_TIMESTAMP,  -- created_at
    CURRENT_TIMESTAMP   -- updated_at
) RETURNING *;

-- name: GetBookingByID :one
SELECT * FROM bookings
WHERE id = $1 AND deleted_at IS NULL;

-- name: GetUserBookings :many
SELECT b.*, e.title as event_title, e.start_time as event_start_time, e.end_time as event_end_time
FROM bookings b
JOIN events e ON b.event_id = e.id
WHERE b.user_id = $1 AND b.deleted_at IS NULL
ORDER BY b.created_at DESC;

-- name: GetBookingsByEvent :many
SELECT b.*, u.email as user_email, u.first_name, u.last_name
FROM bookings b
JOIN users u ON b.user_id = u.id
WHERE b.event_id = $1 AND b.deleted_at IS NULL
ORDER BY b.created_at DESC;

-- name: UpdateBookingStatus :one
UPDATE bookings
SET status = $2, updated_at = CURRENT_TIMESTAMP
WHERE id = $1 AND deleted_at IS NULL
RETURNING *;

-- name: CancelBooking :one
UPDATE bookings
SET status = 'CANCELLED', deleted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
WHERE id = $1 AND deleted_at IS NULL
RETURNING *;

-- name: CountBookingsByEvent :one
SELECT COUNT(*) as count FROM bookings
WHERE event_id = $1 AND status != 'CANCELLED' AND deleted_at IS NULL;

-- name: GetUserBookingCountForEvent :one
SELECT COUNT(*) as count FROM bookings
WHERE user_id = $1 AND event_id = $2 AND status != 'CANCELLED' AND deleted_at IS NULL;

-- Booking Ticket Operations

-- name: CreateBookingTicket :one
INSERT INTO booking_tickets (
    id,
    booking_id,
    ticket_type_id,
    quantity,
    price_per_unit,
    subtotal,
    created_at
) VALUES (
    $1,  -- id
    $2,  -- booking_id
    $3,  -- ticket_type_id
    $4,  -- quantity
    $5,  -- price_per_unit
    $6,  -- subtotal
    CURRENT_TIMESTAMP  -- created_at
) RETURNING *;

-- name: GetBookingTicketsByBookingID :many
SELECT bt.*, tt.name as ticket_type_name
FROM booking_tickets bt
JOIN ticket_types tt ON bt.ticket_type_id = tt.id
WHERE bt.booking_id = $1;

-- name: GetTicketAvailability :one
SELECT
    tt.id,
    tt.name,
    tt.price,
    tt.available_tickets as total_available,
    tt.available_tickets - COALESCE(SUM(bt.quantity), 0) as remaining
FROM ticket_types tt
LEFT JOIN booking_tickets bt ON bt.ticket_type_id = tt.id
LEFT JOIN bookings b ON bt.booking_id = b.id AND b.status != 'CANCELLED' AND b.deleted_at IS NULL
WHERE tt.id = $1
GROUP BY tt.id, tt.name, tt.price, tt.available_tickets;

-- name: GetEventTicketAvailability :many
SELECT
    tt.id,
    tt.name,
    tt.price,
    tt.available_tickets as total_available,
    tt.available_tickets - COALESCE(SUM(bt.quantity), 0) as remaining
FROM ticket_types tt
LEFT JOIN booking_tickets bt ON bt.ticket_type_id = tt.id
LEFT JOIN bookings b ON bt.booking_id = b.id AND b.status != 'CANCELLED' AND b.deleted_at IS NULL
WHERE tt.event_id = $1
GROUP BY tt.id, tt.name, tt.price, tt.available_tickets
ORDER BY tt.price ASC;

-- name: DecrementTicketAvailability :one
UPDATE ticket_types
SET available_tickets = available_tickets - $2
WHERE id = $1 AND available_tickets >= $2
RETURNING *;

-- name: IncrementTicketAvailability :one
UPDATE ticket_types
SET available_tickets = available_tickets + $2
WHERE id = $1
RETURNING *;
<<<<<<< HEAD


-- Dashboard & Ticket Operations

-- name: GetBookingFinancialStats :one
SELECT
    COALESCE(SUM(bt.quantity), 0)::bigint as total_tickets_sold,
    COALESCE(SUM(CASE WHEN b.status = 'CONFIRMED' THEN b.final_amount ELSE 0 END), 0)::float8 as total_revenue,
    COUNT(DISTINCT b.id)::bigint as total_bookings
FROM bookings b
LEFT JOIN booking_tickets bt ON bt.booking_id = b.id
WHERE b.status != 'CANCELLED' AND b.deleted_at IS NULL;

-- name: CreateTicket :one
INSERT INTO tickets (
    id,
    price,
    status,
    event_id,
    user_id,
    ticket_type,
    booking_id,
    qr_code,
    ticket_number
) VALUES (
    $1, $2, $3, $4, $5, $6, $7, $8, $9
) RETURNING *;

-- name: GetTicketsByBookingID :many
SELECT t.*, tt.name as ticket_type_name
FROM tickets t
JOIN ticket_types tt ON t.ticket_type = tt.id
WHERE t.booking_id = $1
ORDER BY t.created_at ASC;

-- name: GetTicketsByUserID :many
SELECT
    t.*,
    tt.name as ticket_type_name,
    e.title as event_title,
    e.slug as event_slug,
    e.start_time as event_start_time,
    e.end_time as event_end_time,
    e.location as event_location,
    e.venue_name as event_venue_name
FROM tickets t
JOIN ticket_types tt ON t.ticket_type = tt.id
JOIN events e ON t.event_id = e.id
JOIN bookings b ON t.booking_id = b.id
WHERE t.user_id = $1 AND b.status != 'CANCELLED' AND b.deleted_at IS NULL
ORDER BY e.start_time ASC, t.created_at DESC;

-- name: GetTicketByCode :one
SELECT
    t.*,
    tt.name as ticket_type_name,
    e.title as event_title,
    e.slug as event_slug,
    e.start_time as event_start_time,
    u.first_name,
    u.last_name,
    u.email as user_email,
    b.status as booking_status
FROM tickets t
JOIN ticket_types tt ON t.ticket_type = tt.id
JOIN events e ON t.event_id = e.id
JOIN users u ON t.user_id = u.id
JOIN bookings b ON t.booking_id = b.id
WHERE (t.qr_code = $1 OR t.ticket_number = $1)
LIMIT 1;

-- name: MarkTicketCheckedIn :one
UPDATE tickets
SET checked_in = TRUE,
    checked_in_at = CURRENT_TIMESTAMP
WHERE id = $1
RETURNING *;

-- name: GetEventCheckinStats :one
SELECT
    COUNT(*)::bigint as total_tickets,
    COUNT(CASE WHEN checked_in = TRUE THEN 1 END)::bigint as checked_in_count
FROM tickets
WHERE event_id = $1 AND status = 'BOOKED';
||||||| a5b493c
=======
-- Dashboard & Ticket Operations

-- name: GetBookingFinancialStats :one
SELECT
    COALESCE(SUM(bt.quantity), 0)::bigint as total_tickets_sold,
    COALESCE(SUM(CASE WHEN b.status = 'CONFIRMED' THEN b.final_amount ELSE 0 END), 0)::float8 as total_revenue,
    COUNT(DISTINCT b.id)::bigint as total_bookings
FROM bookings b
LEFT JOIN booking_tickets bt ON bt.booking_id = b.id
WHERE b.status != 'CANCELLED' AND b.deleted_at IS NULL;

-- name: GetTicketsByUserID :many
SELECT
    t.*,
    tt.name as ticket_type_name,
    e.title as event_title,
    e.slug as event_slug,
    e.start_time as event_start_time,
    e.end_time as event_end_time,
    e.location as event_location,
    e.venue_name as event_venue_name
FROM tickets t
JOIN ticket_types tt ON t.ticket_type_id = tt.id
JOIN bookings b ON t.booking_id = b.id
JOIN events e ON b.event_id = e.id
WHERE b.user_id = $1 AND b.status != 'CANCELLED' AND b.deleted_at IS NULL AND t.deleted_at IS NULL
ORDER BY e.start_time ASC, t.created_at DESC;

-- name: GetTicketByCode :one
SELECT
    t.*,
    tt.name as ticket_type_name,
    e.title as event_title,
    e.slug as event_slug,
    e.start_time as event_start_time,
    u.first_name,
    u.last_name,
    u.email as user_email,
    b.status as booking_status
FROM tickets t
JOIN ticket_types tt ON t.ticket_type_id = tt.id
JOIN bookings b ON t.booking_id = b.id
JOIN events e ON b.event_id = e.id
JOIN users u ON b.user_id = u.id
WHERE (t.qr_code_data = $1 OR t.ticket_number = $1) AND t.deleted_at IS NULL
LIMIT 1;

-- name: GetEventCheckinStats :one
SELECT
    COUNT(t.id)::bigint as total_tickets,
    COUNT(CASE WHEN t.is_checked_in = TRUE THEN 1 END)::bigint as checked_in_count
FROM tickets t
JOIN bookings b ON t.booking_id = b.id
WHERE b.event_id = $1 AND b.status != 'CANCELLED' AND b.deleted_at IS NULL AND t.deleted_at IS NULL;
>>>>>>> f378c14
