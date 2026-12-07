// Package certificate provides cryptographically verifiable Proof-of-Attendance
// certificates and Stake-to-RSVP anti-no-show escrow management.
package certificate

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"strings"

	"github.com/google/uuid"
	"github.com/gorilla/mux"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/dtg-lucifer/everato/internal/db/repository"
	"github.com/dtg-lucifer/everato/internal/utils"
	"github.com/dtg-lucifer/everato/pkg"
)

// SignCertificate computes an HMAC-SHA256 signature for a certificate record.
func SignCertificate(certCode, ticketID, eventID, userID, secret string) string {
	msg := fmt.Sprintf("CERT|%s|%s|%s|%s", certCode, ticketID, eventID, userID)
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(msg))
	return hex.EncodeToString(mac.Sum(nil))
}

// VerifyCertificateSignature checks the HMAC signature of a certificate.
func VerifyCertificateSignature(certCode, ticketID, eventID, userID, signature, secret string) bool {
	expected := SignCertificate(certCode, ticketID, eventID, userID, secret)
	return hmac.Equal([]byte(signature), []byte(expected))
}

// IssueCertificateForTicket creates (or returns existing) verifiable certificate
// for a checked-in ticket.
func IssueCertificateForTicket(
	ctx context.Context,
	repo *repository.Queries,
	ticketID pgtype.UUID,
	secret string,
) (*repository.Certificate, error) {
	details, err := repo.GetTicketDetailsForCert(ctx, ticketID)
	if err != nil {
		return nil, err
	}
	if !details.IsCheckedIn {
		return nil, fmt.Errorf("ticket has not been checked in yet")
	}

	tidStr := uuid.UUID(details.TicketID.Bytes).String()
	eidStr := uuid.UUID(details.EventID.Bytes).String()
	uidStr := uuid.UUID(details.UserID.Bytes).String()
	certCode := "CERT-" + strings.ToUpper(tidStr[:8])
	attendeeName := strings.TrimSpace(details.FirstName + " " + details.LastName)
	sig := SignCertificate(certCode, tidStr, eidStr, uidStr, secret)

	cert, err := repo.CreateCertificate(ctx, repository.CreateCertificateParams{
		ID:           pgtype.UUID{Bytes: uuid.New(), Valid: true},
		CertCode:     certCode,
		TicketID:     details.TicketID,
		EventID:      details.EventID,
		UserID:       details.UserID,
		AttendeeName: attendeeName,
		EventTitle:   details.EventTitle,
		Signature:    sig,
	})
	if err != nil {
		return nil, err
	}
	return &cert, nil
}

// AutoRefundStakeOnCheckin refunds any HELD Stake-to-RSVP escrow for the booking.
func AutoRefundStakeOnCheckin(ctx context.Context, repo *repository.Queries, bookingID pgtype.UUID) (*repository.StakeEscrow, bool) {
	refundRef := "AUTO-RFND-" + strings.ToUpper(uuid.New().String()[:8])
	escrow, err := repo.RefundStakeByBookingID(ctx, repository.RefundStakeByBookingIDParams{
		BookingID: bookingID,
		RefundRef: pgtype.Text{String: refundRef, Valid: true},
	})
	if err != nil {
		return nil, false
	}
	return &escrow, true
}

// ClaimCertificate handles POST /api/v1/certificates/claim/{ticketID}
func ClaimCertificate(wr *utils.HttpWriter, repo *repository.Queries, secret string) {
	logger := pkg.NewLogger()
	defer logger.Close()

	vars := mux.Vars(wr.R)
	ticketUUID := pgtype.UUID{}
	if err := ticketUUID.Scan(vars["ticketID"]); err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "Invalid ticket ID"})
		return
	}

	cert, err := IssueCertificateForTicket(context.Background(), repo, ticketUUID, secret)
	if err != nil {
		wr.Status(http.StatusUnprocessableEntity).Json(utils.M{"error": err.Error()})
		return
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Verifiable certificate issued",
		"data":    cert,
	})
}

// GetMyCertificates handles GET /api/v1/certificates/my
func GetMyCertificates(wr *utils.HttpWriter, repo *repository.Queries) {
	uidStr, _ := wr.R.Context().Value("uid").(string)
	userUUID := pgtype.UUID{}
	if err := userUUID.Scan(uidStr); err != nil {
		wr.Status(http.StatusUnauthorized).Json(utils.M{"error": "Unauthorized"})
		return
	}

	certs, err := repo.GetUserCertificates(context.Background(), userUUID)
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Failed to fetch certificates"})
		return
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Certificates fetched",
		"data":    certs,
	})
}

// VerifyCertificate handles GET /api/v1/certificates/verify/{certCode}
func VerifyCertificate(wr *utils.HttpWriter, repo *repository.Queries, secret string) {
	vars := mux.Vars(wr.R)
	certCode := vars["certCode"]
	if certCode == "" {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "certCode is required"})
		return
	}

	cert, err := repo.GetCertificateByCode(context.Background(), certCode)
	if err != nil {
		if err == pgx.ErrNoRows {
			wr.Status(http.StatusNotFound).Json(utils.M{"error": "Certificate not found", "valid": false})
			return
		}
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Database error"})
		return
	}

	valid := VerifyCertificateSignature(
		cert.CertCode,
		uuid.UUID(cert.TicketID.Bytes).String(),
		uuid.UUID(cert.EventID.Bytes).String(),
		uuid.UUID(cert.UserID.Bytes).String(),
		cert.Signature,
		secret,
	)

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Certificate verification result",
		"valid":   valid,
		"data":    cert,
	})
}

// GetMyStakes handles GET /api/v1/stakes/my
func GetMyStakes(wr *utils.HttpWriter, repo *repository.Queries) {
	uidStr, _ := wr.R.Context().Value("uid").(string)
	userUUID := pgtype.UUID{}
	if err := userUUID.Scan(uidStr); err != nil {
		wr.Status(http.StatusUnauthorized).Json(utils.M{"error": "Unauthorized"})
		return
	}

	stakes, err := repo.GetUserStakes(context.Background(), userUUID)
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Failed to fetch stake escrows"})
		return
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Stake escrows fetched",
		"data":    stakes,
	})
}

// CreateStakeDTO is the payload to lock a Stake-to-RSVP deposit for a booking.
type CreateStakeDTO struct {
	BookingID string  `json:"booking_id"`
	EventID   string  `json:"event_id"`
	Amount    float64 `json:"amount"`
}

// CreateStake handles POST /api/v1/stakes/lock
func CreateStake(wr *utils.HttpWriter, repo *repository.Queries) {
	uidStr, _ := wr.R.Context().Value("uid").(string)
	userUUID := pgtype.UUID{}
	if err := userUUID.Scan(uidStr); err != nil {
		wr.Status(http.StatusUnauthorized).Json(utils.M{"error": "Unauthorized"})
		return
	}

	dto := &CreateStakeDTO{}
	if err := wr.ParseBody(dto); err != nil || dto.BookingID == "" || dto.EventID == "" || dto.Amount <= 0 {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "booking_id, event_id, and positive amount are required"})
		return
	}

	bUUID := pgtype.UUID{}
	eUUID := pgtype.UUID{}
	if err := bUUID.Scan(dto.BookingID); err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "Invalid booking_id"})
		return
	}
	if err := eUUID.Scan(dto.EventID); err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "Invalid event_id"})
		return
	}

	var amt pgtype.Numeric
	_ = amt.Scan(fmt.Sprintf("%.2f", dto.Amount))

	escrow, err := repo.CreateStakeEscrow(context.Background(), repository.CreateStakeEscrowParams{
		ID:        pgtype.UUID{Bytes: uuid.New(), Valid: true},
		BookingID: bUUID,
		EventID:   eUUID,
		UserID:    userUUID,
		Amount:    amt,
	})
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Failed to create stake escrow"})
		return
	}

	wr.Status(http.StatusCreated).Json(utils.M{
		"message": "Stake-to-RSVP deposit held in escrow (auto-refunded on check-in)",
		"data":    escrow,
	})
}
