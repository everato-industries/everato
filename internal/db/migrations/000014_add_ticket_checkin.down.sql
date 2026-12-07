DROP INDEX IF EXISTS idx_tickets_ticket_number;
DROP INDEX IF EXISTS idx_tickets_qr_code;
DROP INDEX IF EXISTS idx_tickets_booking;

ALTER TABLE tickets DROP COLUMN IF EXISTS created_at;
ALTER TABLE tickets DROP COLUMN IF EXISTS checked_in_at;
ALTER TABLE tickets DROP COLUMN IF EXISTS checked_in;
ALTER TABLE tickets DROP COLUMN IF EXISTS ticket_number;
