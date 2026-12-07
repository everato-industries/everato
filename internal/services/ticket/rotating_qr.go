package ticket

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gorilla/mux"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/dtg-lucifer/everato/internal/db/repository"
	"github.com/dtg-lucifer/everato/internal/utils"
	"github.com/dtg-lucifer/everato/pkg"
)

const RotatingQRWindowSeconds int64 = 30

// signRotatingWindow computes an HMAC-SHA256 hex signature for a rotating QR window.
func signRotatingWindow(ticketID, eventID string, window int64, secret string) string {
	msg := fmt.Sprintf("RQR1|%s|%s|%d", ticketID, eventID, window)
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(msg))
	return hex.EncodeToString(mac.Sum(nil))[:24]
}

// GenerateRotatingQRToken builds a time-bound TOTP-style rotating QR string
// that expires every 30 seconds to prevent screenshot sharing.
// Format: RQR1:<ticketID>:<eventID>:<window>:<sig>
func GenerateRotatingQRToken(ticketID, eventID, secret string, now time.Time) (string, int64) {
	unix := now.Unix()
	window := unix / RotatingQRWindowSeconds
	expiresIn := RotatingQRWindowSeconds - (unix % RotatingQRWindowSeconds)
	sig := signRotatingWindow(ticketID, eventID, window, secret)
	token := fmt.Sprintf("RQR1:%s:%s:%d:%s", ticketID, eventID, window, sig)
	return token, expiresIn
}

// VerifyRotatingQRToken validates a rotating QR token against the current
// and immediately preceding 30-second window (clock-skew grace).
func VerifyRotatingQRToken(token, secret string, now time.Time) (ticketID string, eventID string, err error) {
	parts := strings.Split(token, ":")
	if len(parts) != 5 || parts[0] != "RQR1" {
		return "", "", fmt.Errorf("invalid rotating QR format")
	}

	ticketID = parts[1]
	eventID = parts[2]
	window, err := strconv.ParseInt(parts[3], 10, 64)
	if err != nil {
		return "", "", fmt.Errorf("invalid rotating QR window")
	}
	sig := parts[4]

	currentWindow := now.Unix() / RotatingQRWindowSeconds
	if window < currentWindow-1 || window > currentWindow+1 {
		return "", "", fmt.Errorf("rotating QR code expired (screenshot protection)")
	}

	expected := signRotatingWindow(ticketID, eventID, window, secret)
	if !hmac.Equal([]byte(sig), []byte(expected)) {
		return "", "", fmt.Errorf("invalid rotating QR signature")
	}

	return ticketID, eventID, nil
}

// GetRotatingQR handles GET /api/v1/tickets/{ticketID}/rotating-qr
// Returns a fresh 30-second rotating QR token and PNG data URL for anti-screenshot protection.
func GetRotatingQR(wr *utils.HttpWriter, repo *repository.Queries, secret string) {
	logger := pkg.NewLogger()
	defer logger.Close()

	vars := mux.Vars(wr.R)
	ticketIDStr := vars["ticketID"]
	ticketUUID := pgtype.UUID{}
	if err := ticketUUID.Scan(ticketIDStr); err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "Invalid ticket ID"})
		return
	}

	ctx := context.Background()
	t, err := repo.GetTicketByID(ctx, ticketUUID)
	if err != nil {
		if err == pgx.ErrNoRows {
			wr.Status(http.StatusNotFound).Json(utils.M{"error": "Ticket not found"})
			return
		}
		logger.Error("Failed to fetch ticket for rotating QR", "error", err)
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Database error"})
		return
	}

	// Extract EventID from stored static QR payload
	staticPayload, err := VerifyQRData(t.QrCodeData, secret)
	eventID := ""
	if err == nil {
		eventID = staticPayload.EventID
	}

	token, expiresIn := GenerateRotatingQRToken(ticketIDStr, eventID, secret, time.Now())
	qrImage, err := DataURLForQR(token, 256)
	if err != nil {
		logger.Error("Failed to generate rotating QR image", "error", err)
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Failed to generate QR image"})
		return
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Rotating QR generated",
		"data": utils.M{
			"ticket_id":          ticketIDStr,
			"ticket_number":      t.TicketNumber,
			"rotating_qr_data":   token,
			"qr_code_image":      qrImage,
			"expires_in_seconds": expiresIn,
			"window_seconds":     RotatingQRWindowSeconds,
			"is_checked_in":      t.IsCheckedIn,
		},
	})
}
