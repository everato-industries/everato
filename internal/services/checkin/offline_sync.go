package checkin

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/mux"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/dtg-lucifer/everato/internal/db/repository"
	"github.com/dtg-lucifer/everato/internal/services/certificate"
	"github.com/dtg-lucifer/everato/internal/services/pulse"
	"github.com/dtg-lucifer/everato/internal/services/ticket"
	"github.com/dtg-lucifer/everato/internal/utils"
	"github.com/dtg-lucifer/everato/pkg"
)

// OfflineManifestEntry represents a single ticket in the signed offline manifest.
type OfflineManifestEntry struct {
	TicketID     string `json:"ticket_id"`
	TicketNumber string `json:"ticket_number"`
	AttendeeName string `json:"attendee_name"`
	Email        string `json:"email"`
	QRHash       string `json:"qr_hash"`
	IsCheckedIn  bool   `json:"is_checked_in"`
}

// GetOfflineManifest handles GET /api/v1/checkin/events/{eventID}/offline-manifest
// Downloads a compact SHA-256 hashed ticket manifest for zero-internet PWA check-in.
func GetOfflineManifest(wr *utils.HttpWriter, repo *repository.Queries, hmacSecret string) {
	vars := mux.Vars(wr.R)
	eventIDStr := vars["eventID"]
	eventUUID := pgtype.UUID{}
	if err := eventUUID.Scan(eventIDStr); err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "Invalid event ID"})
		return
	}

	rows, err := repo.GetEventTicketsForOfflineManifest(context.Background(), eventUUID)
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Failed to build offline manifest"})
		return
	}

	entries := make([]OfflineManifestEntry, 0, len(rows))
	for _, r := range rows {
		sum := sha256.Sum256([]byte(r.QrCodeData))
		entries = append(entries, OfflineManifestEntry{
			TicketID:     uuid.UUID(r.TicketID.Bytes).String(),
			TicketNumber: r.TicketNumber,
			AttendeeName: r.FirstName + " " + r.LastName,
			Email:        r.Email,
			QRHash:       hex.EncodeToString(sum[:]),
			IsCheckedIn:  r.IsCheckedIn,
		})
	}

	generatedAt := time.Now().UTC().Format(time.RFC3339)
	mac := hmac.New(sha256.New, []byte(hmacSecret))
	mac.Write([]byte(fmt.Sprintf("%s|%d|%s", eventIDStr, len(entries), generatedAt)))
	manifestSig := hex.EncodeToString(mac.Sum(nil))

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Offline check-in manifest generated",
		"data": utils.M{
			"event_id":     eventIDStr,
			"generated_at": generatedAt,
			"total":        len(entries),
			"signature":    manifestSig,
			"tickets":      entries,
		},
	})
}

// OfflineScanItem represents one check-in recorded while offline.
type OfflineScanItem struct {
	TicketID   string `json:"ticket_id"`
	QRData     string `json:"qr_data"`
	Location   string `json:"location"`
	DeviceInfo string `json:"device_info"`
	ScannedAt  string `json:"scanned_at"`
}

// SyncOfflineDTO is the batch sync payload from an offline gate scanner.
type SyncOfflineDTO struct {
	Scans []OfflineScanItem `json:"scans"`
}

// SyncOfflineCheckins handles POST /api/v1/checkin/offline-sync
func SyncOfflineCheckins(wr *utils.HttpWriter, repo *repository.Queries, conn *pgx.Conn, hmacSecret string) {
	logger := pkg.NewLogger()
	defer logger.Close()

	dto := &SyncOfflineDTO{}
	if err := wr.ParseBody(dto); err != nil || len(dto.Scans) == 0 {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "scans array is required"})
		return
	}

	ctx := context.Background()
	adminUUID := resolveAdminUUID(ctx, wr, repo)

	type syncResult struct {
		TicketID string `json:"ticket_id"`
		Status   string `json:"status"` // SYNCED, ALREADY_CHECKED_IN, INVALID
		Message  string `json:"message"`
	}
	results := make([]syncResult, 0, len(dto.Scans))
	syncedCount := 0

	for _, item := range dto.Scans {
		var t repository.Ticket
		var err error
		var eventIDStr string

		if item.QRData != "" {
			if payload, verifyErr := ticket.VerifyQRData(item.QRData, hmacSecret); verifyErr == nil {
				eventIDStr = payload.EventID
				t, err = repo.GetTicketByQRData(ctx, item.QRData)
			} else if tid, eid, rotErr := ticket.VerifyRotatingQRToken(item.QRData, hmacSecret, time.Now()); rotErr == nil {
				eventIDStr = eid
				tUUID := pgtype.UUID{}
				_ = tUUID.Scan(tid)
				t, err = repo.GetTicketByID(ctx, tUUID)
			} else {
				results = append(results, syncResult{TicketID: item.TicketID, Status: "INVALID", Message: "Invalid QR signature"})
				continue
			}
		} else if item.TicketID != "" {
			tUUID := pgtype.UUID{}
			if scanErr := tUUID.Scan(item.TicketID); scanErr != nil {
				results = append(results, syncResult{TicketID: item.TicketID, Status: "INVALID", Message: "Invalid ticket ID"})
				continue
			}
			t, err = repo.GetTicketByID(ctx, tUUID)
		} else {
			results = append(results, syncResult{Status: "INVALID", Message: "Missing ticket_id or qr_data"})
			continue
		}

		if err != nil {
			results = append(results, syncResult{TicketID: item.TicketID, Status: "INVALID", Message: "Ticket not found"})
			continue
		}

		tidStr := uuid.UUID(t.ID.Bytes).String()
		if t.IsCheckedIn {
			results = append(results, syncResult{TicketID: tidStr, Status: "ALREADY_CHECKED_IN", Message: "Conflict resolved: already checked in"})
			continue
		}

		if _, markErr := repo.MarkTicketCheckedIn(ctx, t.ID); markErr != nil {
			results = append(results, syncResult{TicketID: tidStr, Status: "INVALID", Message: "DB error marking checked in"})
			continue
		}

		if eventIDStr == "" {
			if p, pErr := ticket.VerifyQRData(t.QrCodeData, hmacSecret); pErr == nil {
				eventIDStr = p.EventID
			}
		}
		eventUUID := pgtype.UUID{}
		_ = eventUUID.Scan(eventIDStr)

		_, _ = repo.CreateAttendance(ctx, repository.CreateAttendanceParams{
			ID:          pgtype.UUID{Bytes: uuid.New(), Valid: true},
			TicketID:    t.ID,
			EventID:     eventUUID,
			CheckedInBy: adminUUID,
			Location:    pgtype.Text{String: item.Location, Valid: item.Location != ""},
			DeviceInfo:  pgtype.Text{String: item.DeviceInfo + " (offline-sync)", Valid: true},
		})

		_, _ = certificate.IssueCertificateForTicket(ctx, repo, t.ID, hmacSecret)
		certificate.AutoRefundStakeOnCheckin(ctx, repo, t.BookingID)
		pulse.GlobalHub.Broadcast(eventIDStr, "checkin", utils.M{
			"ticket_id":     tidStr,
			"ticket_number": t.TicketNumber,
			"offline_sync":  true,
		})

		syncedCount++
		results = append(results, syncResult{TicketID: tidStr, Status: "SYNCED", Message: "Checked in via offline sync"})
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message":      fmt.Sprintf("Synced %d of %d offline scans", syncedCount, len(dto.Scans)),
		"synced_count": syncedCount,
		"results":      results,
	})
}

func resolveAdminUUID(ctx context.Context, wr *utils.HttpWriter, repo *repository.Queries) pgtype.UUID {
	var adminIDVal any = wr.R.Context().Value("admin_id")
	if adminIDVal == nil {
		adminIDVal = wr.R.Context().Value("uid")
	}
	adminUUID := pgtype.UUID{}
	if idStr, ok := adminIDVal.(string); ok {
		_ = adminUUID.Scan(idStr)
	}
	if !adminUUID.Valid {
		admins, err := repo.GetAllAdmins(ctx)
		if err == nil && len(admins) > 0 {
			adminUUID = admins[0].ID
		}
	}
	return adminUUID
}
