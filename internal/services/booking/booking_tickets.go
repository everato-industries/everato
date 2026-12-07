package booking

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"strings"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/dtg-lucifer/everato/internal/db/repository"
	"github.com/dtg-lucifer/everato/internal/utils"
	"github.com/dtg-lucifer/everato/pkg"
)

func generateTicketSignature(ticketID string, eventID string) string {
	secret := utils.GetEnv("JWT_SECRET", "SUPER_SECRET_KEY")
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(ticketID + ":" + eventID))
	return hex.EncodeToString(mac.Sum(nil))[:16]
}

// ConfirmBooking confirms a pending booking and generates individual tickets with QR codes.
func ConfirmBooking(wr *utils.HttpWriter, repo *repository.Queries, conn *pgx.Conn) {
	logger := pkg.NewLogger()
	defer logger.Close()

	bookingID := utils.GetParam(wr.R, "bookingId")
	if bookingID == "" {
		wr.Status(http.StatusBadRequest).Json(utils.M{"message": "Booking ID is required."})
		return
	}

	bookingUUID, err := utils.StringToUUID(bookingID)
	if err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"message": "Invalid booking ID format."})
		return
	}

	userID, ok := wr.R.Context().Value("uid").(string)
	if !ok || userID == "" {
		wr.Status(http.StatusUnauthorized).Json(utils.M{"message": "Authentication required."})
		return
	}
	userUUID, err := utils.StringToUUID(userID)
	if err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"message": "Invalid user ID format."})
		return
	}

	ctx := wr.R.Context()
	tx, err := conn.Begin(ctx)
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to start transaction."})
		return
	}
	defer tx.Rollback(ctx)

	qtx := repo.WithTx(tx)
	booking, err := qtx.GetBookingByID(ctx, bookingUUID)
	if err != nil {
		if err == pgx.ErrNoRows {
			wr.Status(http.StatusNotFound).Json(utils.M{"message": "Booking not found."})
			return
		}
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to fetch booking."})
		return
	}

	if booking.UserID != userUUID {
		wr.Status(http.StatusForbidden).Json(utils.M{"message": "You are not authorized to confirm this booking."})
		return
	}

	if booking.Status == repository.BookingStatusCANCELLED {
		wr.Status(http.StatusConflict).Json(utils.M{"message": "Cancelled bookings cannot be confirmed."})
		return
	}

	// If already confirmed, return existing tickets
	if booking.Status == repository.BookingStatusCONFIRMED {
		existingTickets, _ := qtx.GetTicketsByBookingID(ctx, bookingUUID)
		tx.Commit(ctx)
		wr.Status(http.StatusOK).Json(utils.M{
			"message": "Booking already confirmed.",
			"data": utils.M{
				"booking": booking,
				"tickets": existingTickets,
			},
		})
		return
	}

	updatedBooking, err := qtx.UpdateBookingStatus(ctx, repository.UpdateBookingStatusParams{
		ID:     bookingUUID,
		Status: repository.BookingStatusCONFIRMED,
	})
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to confirm booking."})
		return
	}

	// Generate individual tickets for each line item in booking_tickets
	bookingTickets, err := qtx.GetBookingTicketsByBookingID(ctx, bookingUUID)
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to load booking items."})
		return
	}

	var generatedTickets []repository.Ticket
	for _, bt := range bookingTickets {
<<<<<<< HEAD
		unitPrice := numericToFloat(bt.PricePerUnit)
		for i := int32(0); i < bt.Quantity; i++ {
			tUUID := uuid.New()
			tPgUUID := uuidToPgtype(tUUID)
			shortID := strings.ToUpper(strings.ReplaceAll(tUUID.String(), "-", "")[:8])
			ticketNumber := fmt.Sprintf("EVT-%s", shortID)
			sig := generateTicketSignature(tUUID.String(), booking.EventID.String())
			qrData := fmt.Sprintf("EVERATO|%s|%s|%s", ticketNumber, tUUID.String(), sig)

			ticket, err := qtx.CreateTicket(ctx, repository.CreateTicketParams{
				ID:           tPgUUID,
				Price:        unitPrice,
				Status:       repository.TicketStatusBOOKED,
				EventID:      booking.EventID,
				UserID:       booking.UserID,
				TicketType:   bt.TicketTypeID,
				BookingID:    booking.ID,
				QrCode:       pgtype.Text{String: qrData, Valid: true},
				TicketNumber: pgtype.Text{String: ticketNumber, Valid: true},
			})
			if err != nil {
				logger.StdoutLogger.Error("Failed to create ticket", "err", err.Error())
				wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to generate tickets."})
				return
			}
			generatedTickets = append(generatedTickets, ticket)
		}
	}

	if err := tx.Commit(ctx); err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to commit confirmation."})
		return
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Booking confirmed and tickets generated!",
		"data": utils.M{
			"booking": updatedBooking,
			"tickets": generatedTickets,
		},
	})
}

// GetMyTickets returns all active tickets for the authenticated user.
func GetMyTickets(wr *utils.HttpWriter, repo *repository.Queries) {
	userID, ok := wr.R.Context().Value("uid").(string)
	if !ok || userID == "" {
		wr.Status(http.StatusUnauthorized).Json(utils.M{"message": "Authentication required."})
		return
	}

	userUUID, err := utils.StringToUUID(userID)
	if err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"message": "Invalid user ID format."})
		return
	}

	tickets, err := repo.GetTicketsByUserID(wr.R.Context(), userUUID)
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to retrieve tickets."})
		return
	}

	if tickets == nil {
		tickets = []repository.GetTicketsByUserIDRow{}
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Tickets retrieved successfully.",
		"data":    tickets,
		"count":   len(tickets),
	})
}

// GetEventBookings returns all bookings and check-in stats for an event (admin).
func GetEventBookings(wr *utils.HttpWriter, repo *repository.Queries) {
	eventID := utils.GetParam(wr.R, "eventId")
	if eventID == "" {
		wr.Status(http.StatusBadRequest).Json(utils.M{"message": "Event ID is required."})
		return
	}

	eventUUID, err := utils.StringToUUID(eventID)
	if err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"message": "Invalid event ID format."})
		return
	}

	ctx := wr.R.Context()
	bookings, err := repo.GetBookingsByEvent(ctx, eventUUID)
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to retrieve event bookings."})
		return
	}
	if bookings == nil {
		bookings = []repository.GetBookingsByEventRow{}
	}

	checkinStats, err := repo.GetEventCheckinStats(ctx, eventUUID)
	if err != nil {
		checkinStats = repository.GetEventCheckinStatsRow{}
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Event bookings retrieved successfully.",
		"data": utils.M{
			"bookings":      bookings,
			"checkin_stats": checkinStats,
		},
	})
}

// CheckinRequest represents a ticket check-in payload.
type CheckinRequest struct {
	Code string `json:"code"`
}

// CheckInTicket validates a ticket number or QR code and marks it checked-in.
func CheckInTicket(wr *utils.HttpWriter, repo *repository.Queries) {
	var req CheckinRequest
	if err := wr.ParseBody(&req); err != nil || strings.TrimSpace(req.Code) == "" {
		wr.Status(http.StatusBadRequest).Json(utils.M{"message": "Ticket code or QR data is required."})
		return
	}

	code := strings.TrimSpace(req.Code)
	ctx := wr.R.Context()

	ticket, err := repo.GetTicketByCode(ctx, pgtype.Text{String: code, Valid: true})
	if err != nil {
		if err == pgx.ErrNoRows {
			wr.Status(http.StatusNotFound).Json(utils.M{
				"valid":   false,
				"message": "Ticket not found. Please verify the ticket number or QR code.",
			})
			return
		}
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to verify ticket."})
		return
	}

	if ticket.BookingStatus == repository.BookingStatusCANCELLED || ticket.Status == repository.TicketStatusCANCELLED {
		wr.Status(http.StatusBadRequest).Json(utils.M{
			"valid":   false,
			"message": "This ticket has been cancelled.",
			"ticket":  ticket,
		})
		return
	}

	if ticket.CheckedIn {
		wr.Status(http.StatusOK).Json(utils.M{
			"valid":              false,
			"already_checked_in": true,
			"message":            "Ticket was already checked in.",
			"ticket":             ticket,
		})
		return
	}

	updated, err := repo.MarkTicketCheckedIn(ctx, ticket.ID)
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to mark ticket as checked in."})
		return
	}

	ticket.CheckedIn = updated.CheckedIn
||||||| a5b493c
=======
		for i := int32(0); i < bt.Quantity; i++ {
			tUUID := uuid.New()
			tPgUUID := uuidToPgtype(tUUID)
			shortID := strings.ToUpper(strings.ReplaceAll(tUUID.String(), "-", "")[:8])
			ticketNumber := fmt.Sprintf("EVT-%s", shortID)
			sig := generateTicketSignature(tUUID.String(), booking.EventID.String())
			qrData := fmt.Sprintf("EVERATO|%s|%s|%s", ticketNumber, tUUID.String(), sig)

			ticket, err := qtx.CreateTicket(ctx, repository.CreateTicketParams{
				ID:           tPgUUID,
				BookingID:    booking.ID,
				TicketTypeID: bt.TicketTypeID,
				TicketNumber: ticketNumber,
				QrCodeData:   qrData,
				QrCodeImage:  pgtype.Text{Valid: false},
			})
			if err != nil {
				logger.StdoutLogger.Error("Failed to create ticket", "err", err.Error())
				wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to generate tickets."})
				return
			}
			generatedTickets = append(generatedTickets, ticket)
		}
	}

	if err := tx.Commit(ctx); err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to commit confirmation."})
		return
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Booking confirmed and tickets generated!",
		"data": utils.M{
			"booking": updatedBooking,
			"tickets": generatedTickets,
		},
	})
}

// GetMyTickets returns all active tickets for the authenticated user.
func GetMyTickets(wr *utils.HttpWriter, repo *repository.Queries) {
	userID, ok := wr.R.Context().Value("uid").(string)
	if !ok || userID == "" {
		wr.Status(http.StatusUnauthorized).Json(utils.M{"message": "Authentication required."})
		return
	}

	userUUID, err := utils.StringToUUID(userID)
	if err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"message": "Invalid user ID format."})
		return
	}

	tickets, err := repo.GetTicketsByUserID(wr.R.Context(), userUUID)
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to retrieve tickets."})
		return
	}

	if tickets == nil {
		tickets = []repository.GetTicketsByUserIDRow{}
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Tickets retrieved successfully.",
		"data":    tickets,
		"count":   len(tickets),
	})
}

// GetEventBookings returns all bookings and check-in stats for an event (admin).
func GetEventBookings(wr *utils.HttpWriter, repo *repository.Queries) {
	eventID := utils.GetParam(wr.R, "eventId")
	if eventID == "" {
		wr.Status(http.StatusBadRequest).Json(utils.M{"message": "Event ID is required."})
		return
	}

	eventUUID, err := utils.StringToUUID(eventID)
	if err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"message": "Invalid event ID format."})
		return
	}

	ctx := wr.R.Context()
	bookings, err := repo.GetBookingsByEvent(ctx, eventUUID)
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to retrieve event bookings."})
		return
	}
	if bookings == nil {
		bookings = []repository.GetBookingsByEventRow{}
	}

	checkinStats, err := repo.GetEventCheckinStats(ctx, eventUUID)
	if err != nil {
		checkinStats = repository.GetEventCheckinStatsRow{}
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Event bookings retrieved successfully.",
		"data": utils.M{
			"bookings":      bookings,
			"checkin_stats": checkinStats,
		},
	})
}

// CheckinRequest represents a ticket check-in payload.
type CheckinRequest struct {
	Code string `json:"code"`
}

// CheckInTicket validates a ticket number or QR code and marks it checked-in.
func CheckInTicket(wr *utils.HttpWriter, repo *repository.Queries) {
	var req CheckinRequest
	if err := wr.ParseBody(&req); err != nil || strings.TrimSpace(req.Code) == "" {
		wr.Status(http.StatusBadRequest).Json(utils.M{"message": "Ticket code or QR data is required."})
		return
	}

	code := strings.TrimSpace(req.Code)
	ctx := wr.R.Context()

	ticket, err := repo.GetTicketByCode(ctx, code)
	if err != nil {
		if err == pgx.ErrNoRows {
			wr.Status(http.StatusNotFound).Json(utils.M{
				"valid":   false,
				"message": "Ticket not found. Please verify the ticket number or QR code.",
			})
			return
		}
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to verify ticket."})
		return
	}

	if ticket.BookingStatus == repository.BookingStatusCANCELLED {
		wr.Status(http.StatusBadRequest).Json(utils.M{
			"valid":   false,
			"message": "This ticket has been cancelled.",
			"ticket":  ticket,
		})
		return
	}

	if ticket.IsCheckedIn {
		wr.Status(http.StatusOK).Json(utils.M{
			"valid":              false,
			"already_checked_in": true,
			"message":            "Ticket was already checked in.",
			"ticket":             ticket,
		})
		return
	}

	updated, err := repo.MarkTicketCheckedIn(ctx, ticket.ID)
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to mark ticket as checked in."})
		return
	}

	ticket.IsCheckedIn = updated.IsCheckedIn
>>>>>>> f378c14
	ticket.CheckedInAt = updated.CheckedInAt

	wr.Status(http.StatusOK).Json(utils.M{
		"valid":   true,
		"message": "Check-in successful! Welcome to " + ticket.EventTitle,
		"ticket":  ticket,
	})
}
