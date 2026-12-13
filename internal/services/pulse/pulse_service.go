package pulse

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"math"
	"net/http"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/mux"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/dtg-lucifer/everato/internal/db/repository"
	"github.com/dtg-lucifer/everato/internal/utils"
	"github.com/dtg-lucifer/everato/pkg"
)

// SeatHoldDuration is the distributed TTL for a held seat before auto-expiry.
const SeatHoldDuration = 5 * time.Minute

// CalculateSurgeMultiplier computes a demand-based price multiplier from
// seat utilization and recent 1-hour booking velocity.
func CalculateSurgeMultiplier(totalSeats, availableSeats int32, recentBookings int64) (float64, string) {
	if totalSeats <= 0 {
		return 1.0, "NORMAL"
	}

	utilization := float64(totalSeats-availableSeats) / float64(totalSeats)
	multiplier := 1.0

	// Capacity pressure
	if utilization >= 0.90 {
		multiplier += 0.50
	} else if utilization >= 0.75 {
		multiplier += 0.30
	} else if utilization >= 0.50 {
		multiplier += 0.15
	}

	// Velocity pressure (bookings in the last hour)
	if recentBookings >= 20 {
		multiplier += 0.35
	} else if recentBookings >= 10 {
		multiplier += 0.20
	} else if recentBookings >= 5 {
		multiplier += 0.10
	}

	multiplier = math.Round(multiplier*100) / 100
	if multiplier > 2.0 {
		multiplier = 2.0
	}

	tier := "NORMAL"
	if multiplier >= 1.5 {
		tier = "PEAK_SURGE"
	} else if multiplier >= 1.2 {
		tier = "HIGH_DEMAND"
	} else if multiplier > 1.0 {
		tier = "WARMING_UP"
	}

	return multiplier, tier
}

// GetSeatMap handles GET /api/v1/pulse/events/{eventID}/seats
func GetSeatMap(wr *utils.HttpWriter, repo *repository.Queries) {
	vars := mux.Vars(wr.R)
	eventIDStr := vars["eventID"]
	eventUUID := pgtype.UUID{}
	if err := eventUUID.Scan(eventIDStr); err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "Invalid event ID"})
		return
	}

	ctx := context.Background()
	_ = repo.DeleteExpiredSeatLocks(ctx, eventUUID)

	locks, err := repo.GetEventSeatLocks(ctx, eventUUID)
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Failed to fetch seat locks"})
		return
	}

	type seatInfo struct {
		SeatLabel string `json:"seat_label"`
		Status    string `json:"status"`
		UserID    string `json:"user_id"`
		ExpiresAt string `json:"expires_at"`
	}
	seats := make([]seatInfo, 0, len(locks))
	for _, l := range locks {
		seats = append(seats, seatInfo{
			SeatLabel: l.SeatLabel,
			Status:    l.Status,
			UserID:    uuid.UUID(l.UserID.Bytes).String(),
			ExpiresAt: l.ExpiresAt.Time.UTC().Format(time.RFC3339),
		})
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Seat map fetched",
		"data": utils.M{
			"event_id": eventIDStr,
			"seats":    seats,
		},
	})
}

// LockSeatDTO is the request payload to lock a seat.
type LockSeatDTO struct {
	SeatLabel    string `json:"seat_label"`
	TicketTypeID string `json:"ticket_type_id,omitempty"`
}

// LockSeat handles POST /api/v1/pulse/events/{eventID}/seats/lock
func LockSeat(wr *utils.HttpWriter, repo *repository.Queries) {
	logger := pkg.NewLogger()
	defer logger.Close()

	vars := mux.Vars(wr.R)
	eventIDStr := vars["eventID"]
	eventUUID := pgtype.UUID{}
	if err := eventUUID.Scan(eventIDStr); err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "Invalid event ID"})
		return
	}

	uidVal := wr.R.Context().Value("uid")
	uidStr, ok := uidVal.(string)
	if !ok || uidStr == "" {
		wr.Status(http.StatusUnauthorized).Json(utils.M{"error": "Unauthorized"})
		return
	}
	userUUID := pgtype.UUID{}
	if err := userUUID.Scan(uidStr); err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "Invalid user ID"})
		return
	}

	dto := &LockSeatDTO{}
	if err := wr.ParseBody(dto); err != nil || dto.SeatLabel == "" {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "seat_label is required"})
		return
	}

	ttUUID := pgtype.UUID{}
	if dto.TicketTypeID != "" {
		_ = ttUUID.Scan(dto.TicketTypeID)
	}

	ctx := context.Background()
	_ = repo.DeleteExpiredSeatLocks(ctx, eventUUID)

	expiresAt := time.Now().Add(SeatHoldDuration)
	lock, err := repo.UpsertSeatLock(ctx, repository.UpsertSeatLockParams{
		ID:           pgtype.UUID{Bytes: uuid.New(), Valid: true},
		EventID:      eventUUID,
		TicketTypeID: ttUUID,
		SeatLabel:    dto.SeatLabel,
		UserID:       userUUID,
		ExpiresAt:    pgtype.Timestamptz{Time: expiresAt, Valid: true},
	})
	if err != nil {
		if err == pgx.ErrNoRows {
			wr.Status(http.StatusConflict).Json(utils.M{"error": "Seat is currently locked or booked by another attendee"})
			return
		}
		logger.Error("Failed to lock seat", "error", err)
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Failed to lock seat"})
		return
	}

	GlobalHub.Broadcast(eventIDStr, "seat_locked", utils.M{
		"seat_label": lock.SeatLabel,
		"user_id":    uidStr,
		"status":     lock.Status,
		"expires_at": expiresAt.UTC().Format(time.RFC3339),
	})

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Seat locked for 5 minutes",
		"data": utils.M{
			"seat_label": lock.SeatLabel,
			"status":     lock.Status,
			"expires_at": expiresAt.UTC().Format(time.RFC3339),
		},
	})
}

// UnlockSeat handles POST /api/v1/pulse/events/{eventID}/seats/unlock
func UnlockSeat(wr *utils.HttpWriter, repo *repository.Queries) {
	vars := mux.Vars(wr.R)
	eventIDStr := vars["eventID"]
	eventUUID := pgtype.UUID{}
	if err := eventUUID.Scan(eventIDStr); err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "Invalid event ID"})
		return
	}

	uidVal := wr.R.Context().Value("uid")
	uidStr, _ := uidVal.(string)
	userUUID := pgtype.UUID{}
	_ = userUUID.Scan(uidStr)

	dto := &LockSeatDTO{}
	if err := wr.ParseBody(dto); err != nil || dto.SeatLabel == "" {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "seat_label is required"})
		return
	}

	ctx := context.Background()
	if err := repo.ReleaseSeatLock(ctx, repository.ReleaseSeatLockParams{
		EventID:   eventUUID,
		SeatLabel: dto.SeatLabel,
		UserID:    userUUID,
	}); err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Failed to release seat lock"})
		return
	}

	GlobalHub.Broadcast(eventIDStr, "seat_released", utils.M{
		"seat_label": dto.SeatLabel,
		"user_id":    uidStr,
	})

	wr.Status(http.StatusOK).Json(utils.M{"message": "Seat lock released"})
}

// GetDynamicPricing handles GET /api/v1/pulse/events/{eventID}/pricing
func GetDynamicPricing(wr *utils.HttpWriter, repo *repository.Queries) {
	vars := mux.Vars(wr.R)
	eventIDStr := vars["eventID"]
	eventUUID := pgtype.UUID{}
	if err := eventUUID.Scan(eventIDStr); err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "Invalid event ID"})
		return
	}

	ctx := context.Background()
	event, err := repo.GetEventByID(ctx, eventUUID)
	if err != nil {
		if err == pgx.ErrNoRows {
			wr.Status(http.StatusNotFound).Json(utils.M{"error": "Event not found"})
			return
		}
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Database error"})
		return
	}

	recentCount, _ := repo.GetRecentBookingCountForEvent(ctx, eventUUID)
	multiplier, tier := CalculateSurgeMultiplier(event.TotalSeats, event.AvailableSeats, recentCount)

	var num pgtype.Numeric
	_ = num.Scan(fmt.Sprintf("%.2f", multiplier))
	_, _ = repo.UpdateEventSurgeMultiplier(ctx, repository.UpdateEventSurgeMultiplierParams{
		ID:              eventUUID,
		SurgeMultiplier: num,
	})

	utilization := 0.0
	if event.TotalSeats > 0 {
		utilization = math.Round((float64(event.TotalSeats-event.AvailableSeats)/float64(event.TotalSeats))*1000) / 10
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Dynamic pricing calculated",
		"data": utils.M{
			"event_id":           eventIDStr,
			"surge_multiplier":   multiplier,
			"demand_tier":        tier,
			"utilization_pct":    utilization,
			"recent_bookings_1h": recentCount,
			"available_seats":    event.AvailableSeats,
			"total_seats":        event.TotalSeats,
		},
	})
}

// AskQuestionDTO is the payload for posting a live Q&A question.
type AskQuestionDTO struct {
	Question   string `json:"question"`
	AuthorName string `json:"author_name"`
}

// GetQuestions handles GET /api/v1/pulse/events/{eventID}/qa
func GetQuestions(wr *utils.HttpWriter, repo *repository.Queries) {
	vars := mux.Vars(wr.R)
	eventUUID := pgtype.UUID{}
	if err := eventUUID.Scan(vars["eventID"]); err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "Invalid event ID"})
		return
	}

	questions, err := repo.GetEventQuestions(context.Background(), eventUUID)
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Failed to fetch questions"})
		return
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Questions fetched",
		"data":    questions,
	})
}

// AskQuestion handles POST /api/v1/pulse/events/{eventID}/qa
func AskQuestion(wr *utils.HttpWriter, repo *repository.Queries) {
	vars := mux.Vars(wr.R)
	eventIDStr := vars["eventID"]
	eventUUID := pgtype.UUID{}
	if err := eventUUID.Scan(eventIDStr); err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "Invalid event ID"})
		return
	}

	uidStr, _ := wr.R.Context().Value("uid").(string)
	userUUID := pgtype.UUID{}
	if err := userUUID.Scan(uidStr); err != nil {
		wr.Status(http.StatusUnauthorized).Json(utils.M{"error": "Unauthorized"})
		return
	}

	dto := &AskQuestionDTO{}
	if err := wr.ParseBody(dto); err != nil || dto.Question == "" {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "question is required"})
		return
	}
	if dto.AuthorName == "" {
		dto.AuthorName = "Attendee"
	}

	q, err := repo.CreateEventQuestion(context.Background(), repository.CreateEventQuestionParams{
		ID:         pgtype.UUID{Bytes: uuid.New(), Valid: true},
		EventID:    eventUUID,
		UserID:     userUUID,
		AuthorName: dto.AuthorName,
		Question:   dto.Question,
	})
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Failed to post question"})
		return
	}

	GlobalHub.Broadcast(eventIDStr, "question_added", q)

	wr.Status(http.StatusCreated).Json(utils.M{
		"message": "Question posted",
		"data":    q,
	})
}

// UpvoteQuestion handles POST /api/v1/pulse/events/{eventID}/qa/{questionID}/upvote
func UpvoteQuestion(wr *utils.HttpWriter, repo *repository.Queries) {
	vars := mux.Vars(wr.R)
	eventIDStr := vars["eventID"]
	qUUID := pgtype.UUID{}
	if err := qUUID.Scan(vars["questionID"]); err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "Invalid question ID"})
		return
	}

	uidStr, _ := wr.R.Context().Value("uid").(string)
	userUUID := pgtype.UUID{}
	if err := userUUID.Scan(uidStr); err != nil {
		wr.Status(http.StatusUnauthorized).Json(utils.M{"error": "Unauthorized"})
		return
	}

	ctx := context.Background()
	if err := repo.AddQuestionUpvote(ctx, repository.AddQuestionUpvoteParams{
		QuestionID: qUUID,
		UserID:     userUUID,
	}); err != nil {
		wr.Status(http.StatusConflict).Json(utils.M{"error": "Already upvoted"})
		return
	}

	q, err := repo.IncrementQuestionUpvoteCount(ctx, qUUID)
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Failed to upvote"})
		return
	}

	GlobalHub.Broadcast(eventIDStr, "question_upvoted", q)

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Upvoted",
		"data":    q,
	})
}

// AnswerQuestion handles POST /api/v1/pulse/events/{eventID}/qa/{questionID}/answer
func AnswerQuestion(wr *utils.HttpWriter, repo *repository.Queries) {
	vars := mux.Vars(wr.R)
	eventIDStr := vars["eventID"]
	qUUID := pgtype.UUID{}
	if err := qUUID.Scan(vars["questionID"]); err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "Invalid question ID"})
		return
	}

	q, err := repo.MarkQuestionAnswered(context.Background(), qUUID)
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Failed to mark question answered"})
		return
	}

	GlobalHub.Broadcast(eventIDStr, "question_answered", q)

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Question marked as answered",
		"data":    q,
	})
}

// CreateBoothDTO is the payload to create a gamified booth.
type CreateBoothDTO struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	Points      int32  `json:"points"`
}

// CreateBooth handles POST /api/v1/pulse/events/{eventID}/booths
func CreateBooth(wr *utils.HttpWriter, repo *repository.Queries) {
	vars := mux.Vars(wr.R)
	eventUUID := pgtype.UUID{}
	if err := eventUUID.Scan(vars["eventID"]); err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "Invalid event ID"})
		return
	}

	dto := &CreateBoothDTO{}
	if err := wr.ParseBody(dto); err != nil || dto.Name == "" {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "name is required"})
		return
	}
	if dto.Points <= 0 {
		dto.Points = 10
	}

	buf := make([]byte, 12)
	_, _ = rand.Read(buf)
	token := "BOOTH-" + hex.EncodeToString(buf)

	booth, err := repo.CreateEventBooth(context.Background(), repository.CreateEventBoothParams{
		ID:          pgtype.UUID{Bytes: uuid.New(), Valid: true},
		EventID:     eventUUID,
		Name:        dto.Name,
		Description: dto.Description,
		Points:      dto.Points,
		QrToken:     token,
	})
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Failed to create booth"})
		return
	}

	wr.Status(http.StatusCreated).Json(utils.M{
		"message": "Booth created",
		"data":    booth,
	})
}

// GetBoothsAndLeaderboard handles GET /api/v1/pulse/events/{eventID}/booths
func GetBoothsAndLeaderboard(wr *utils.HttpWriter, repo *repository.Queries) {
	vars := mux.Vars(wr.R)
	eventUUID := pgtype.UUID{}
	if err := eventUUID.Scan(vars["eventID"]); err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "Invalid event ID"})
		return
	}

	ctx := context.Background()
	booths, err := repo.GetEventBooths(ctx, eventUUID)
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Failed to fetch booths"})
		return
	}

	leaderboard, err := repo.GetEventLeaderboard(ctx, eventUUID)
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Failed to fetch leaderboard"})
		return
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Booth passport loaded",
		"data": utils.M{
			"booths":      booths,
			"leaderboard": leaderboard,
		},
	})
}

// ScanBoothDTO is the payload when an attendee scans a booth QR token.
type ScanBoothDTO struct {
	QRToken string `json:"qr_token"`
}

// ScanBooth handles POST /api/v1/pulse/events/{eventID}/booths/scan
func ScanBooth(wr *utils.HttpWriter, repo *repository.Queries) {
	vars := mux.Vars(wr.R)
	eventIDStr := vars["eventID"]

	uidStr, _ := wr.R.Context().Value("uid").(string)
	userUUID := pgtype.UUID{}
	if err := userUUID.Scan(uidStr); err != nil {
		wr.Status(http.StatusUnauthorized).Json(utils.M{"error": "Unauthorized"})
		return
	}

	dto := &ScanBoothDTO{}
	if err := wr.ParseBody(dto); err != nil || dto.QRToken == "" {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "qr_token is required"})
		return
	}

	ctx := context.Background()
	booth, err := repo.GetBoothByQRToken(ctx, dto.QRToken)
	if err != nil {
		wr.Status(http.StatusNotFound).Json(utils.M{"error": "Booth QR not found"})
		return
	}

	visit, err := repo.RecordBoothVisit(ctx, repository.RecordBoothVisitParams{
		ID:           pgtype.UUID{Bytes: uuid.New(), Valid: true},
		BoothID:      booth.ID,
		EventID:      booth.EventID,
		UserID:       userUUID,
		PointsEarned: booth.Points,
	})
	if err != nil {
		wr.Status(http.StatusConflict).Json(utils.M{"error": "You already collected points for this booth"})
		return
	}

	GlobalHub.Broadcast(eventIDStr, "booth_visit", utils.M{
		"booth_name":    booth.Name,
		"points_earned": booth.Points,
		"user_id":       uidStr,
	})

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Booth points collected!",
		"data": utils.M{
			"booth_name":    booth.Name,
			"points_earned": visit.PointsEarned,
		},
	})
}
