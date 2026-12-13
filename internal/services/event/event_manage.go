package event

import (
	"net/http"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/dtg-lucifer/everato/internal/db/repository"
	"github.com/dtg-lucifer/everato/internal/utils"
	"github.com/dtg-lucifer/everato/pkg"
)

// UpdateEventDTO represents the payload for updating an existing event by slug.
type UpdateEventDTO struct {
	Title              *string         `json:"title"`
	Description        *string         `json:"description"`
	StartTime          *string         `json:"start_time"`
	EndTime            *string         `json:"end_time"`
	Location           *string         `json:"location"`
	BannerURL          *string         `json:"banner_url"`
	Banner             *string         `json:"banner"`
	IconURL            *string         `json:"icon_url"`
	Icon               *string         `json:"icon"`
	TotalSeats         *int32          `json:"total_seats"`
	AvailableSeats     *int32          `json:"available_seats"`
	OrganizerName      *string         `json:"organizer_name"`
	OrganizerEmail     *string         `json:"organizer_email"`
	OrganizerPhone     *string         `json:"organizer_phone"`
	Organization       *string         `json:"organization"`
	ContactEmail       *string         `json:"contact_email"`
	ContactPhone       *string         `json:"contact_phone"`
	RefundPolicy       *string         `json:"refund_policy"`
	TermsAndConditions *string         `json:"terms_and_conditions"`
	EventType          *string         `json:"event_type"`
	Category           *string         `json:"category"`
	MaxTicketsPerUser  *int32          `json:"max_tickets_per_user"`
	BookingStartTime   *string         `json:"booking_start_time"`
	BookingEndTime     *string         `json:"booking_end_time"`
	Tags               []string        `json:"tags"`
	WebsiteURL         *string         `json:"website_url"`
	FacebookURL        *string         `json:"facebook_url"`
	TwitterURL         *string         `json:"twitter_url"`
	InstagramURL       *string         `json:"instagram_url"`
	LinkedinURL        *string         `json:"linkedin_url"`
	VenueName          *string         `json:"venue_name"`
	AddressLine1       *string         `json:"address_line1"`
	AddressLine2       *string         `json:"address_line2"`
	City               *string         `json:"city"`
	State              *string         `json:"state"`
	PostalCode         *string         `json:"postal_code"`
	Country            *string         `json:"country"`
	TicketTypes        []TicketTypeDTO `json:"ticket_types"`
}

func parseTimeOrKeep(newVal *string, existing pgtype.Timestamptz) pgtype.Timestamptz {
	if newVal == nil || *newVal == "" {
		return existing
	}
	if t, err := time.Parse(time.RFC3339, *newVal); err == nil {
		return pgtype.Timestamptz{Time: t, Valid: true}
	}
	if t, err := time.Parse("2006-01-02T15:04", *newVal); err == nil {
		return pgtype.Timestamptz{Time: t, Valid: true}
	}
	return existing
}

func pickText(newVal *string, existing pgtype.Text) pgtype.Text {
	if newVal == nil {
		return existing
	}
	if *newVal == "" {
		return pgtype.Text{Valid: false}
	}
	return pgtype.Text{String: *newVal, Valid: true}
}

func pickString(newVal *string, existing string) string {
	if newVal == nil || *newVal == "" {
		return existing
	}
	return *newVal
}

// UpdateEventBySlug updates an event and optionally its ticket types.
func UpdateEventBySlug(wr *utils.HttpWriter, repo *repository.Queries, conn DBBeginner) {
	logger := pkg.NewLogger()
	defer logger.Close()

	slug := utils.GetParam(wr.R, "slug")
	if slug == "" {
		wr.Status(http.StatusBadRequest).Json(utils.M{"message": "Event slug is required"})
		return
	}

	var dto UpdateEventDTO
	if err := wr.ParseBody(&dto); err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"message": "Invalid request body", "error": err.Error()})
		return
	}

	ctx := wr.R.Context()
	existing, err := repo.GetEventBySlug(ctx, slug)
	if err != nil {
		if err == pgx.ErrNoRows {
			wr.Status(http.StatusNotFound).Json(utils.M{"message": "Event not found"})
			return
		}
		logger.Error("Failed to fetch event for update", "slug", slug, "error", err)
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Database error", "error": err.Error()})
		return
	}

	banner := existing.Banner
	if dto.BannerURL != nil && *dto.BannerURL != "" {
		banner = *dto.BannerURL
	} else if dto.Banner != nil && *dto.Banner != "" {
		banner = *dto.Banner
	}

	icon := existing.Icon
	if dto.IconURL != nil && *dto.IconURL != "" {
		icon = *dto.IconURL
	} else if dto.Icon != nil && *dto.Icon != "" {
		icon = *dto.Icon
	}

	totalSeats := existing.TotalSeats
	if dto.TotalSeats != nil {
		totalSeats = *dto.TotalSeats
	}
	availableSeats := existing.AvailableSeats
	if dto.AvailableSeats != nil {
		availableSeats = *dto.AvailableSeats
	}

	maxTickets := existing.MaxTicketsPerUser
	if dto.MaxTicketsPerUser != nil {
		maxTickets = pgtype.Int4{Int32: *dto.MaxTicketsPerUser, Valid: true}
	}

	tags := existing.Tags
	if dto.Tags != nil {
		tags = dto.Tags
	}

	tx, err := conn.Begin(ctx)
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to start transaction", "error": err.Error()})
		return
	}
	defer tx.Rollback(ctx)

	qtx := repo.WithTx(tx)
	updated, err := qtx.UpdateEventBySlug(ctx, repository.UpdateEventBySlugParams{
		Slug:               slug,
		Title:              pickString(dto.Title, existing.Title),
		Description:        pickString(dto.Description, existing.Description),
		Banner:             banner,
		Icon:               icon,
		StartTime:          parseTimeOrKeep(dto.StartTime, existing.StartTime),
		EndTime:            parseTimeOrKeep(dto.EndTime, existing.EndTime),
		Location:           pickText(dto.Location, existing.Location),
		TotalSeats:         totalSeats,
		AvailableSeats:     availableSeats,
		OrganizerName:      pickText(dto.OrganizerName, existing.OrganizerName),
		OrganizerEmail:     pickText(dto.OrganizerEmail, existing.OrganizerEmail),
		OrganizerPhone:     pickText(dto.OrganizerPhone, existing.OrganizerPhone),
		Organization:       pickText(dto.Organization, existing.Organization),
		ContactEmail:       pickText(dto.ContactEmail, existing.ContactEmail),
		ContactPhone:       pickText(dto.ContactPhone, existing.ContactPhone),
		RefundPolicy:       pickText(dto.RefundPolicy, existing.RefundPolicy),
		TermsAndConditions: pickText(dto.TermsAndConditions, existing.TermsAndConditions),
		EventType:          pickText(dto.EventType, existing.EventType),
		Category:           pickText(dto.Category, existing.Category),
		MaxTicketsPerUser:  maxTickets,
		BookingStartTime:   parseTimeOrKeep(dto.BookingStartTime, existing.BookingStartTime),
		BookingEndTime:     parseTimeOrKeep(dto.BookingEndTime, existing.BookingEndTime),
		Tags:               tags,
		WebsiteUrl:         pickText(dto.WebsiteURL, existing.WebsiteUrl),
		FacebookUrl:        pickText(dto.FacebookURL, existing.FacebookUrl),
		TwitterUrl:         pickText(dto.TwitterURL, existing.TwitterUrl),
		InstagramUrl:       pickText(dto.InstagramURL, existing.InstagramUrl),
		LinkedinUrl:        pickText(dto.LinkedinURL, existing.LinkedinUrl),
		VenueName:          pickText(dto.VenueName, existing.VenueName),
		AddressLine1:       pickText(dto.AddressLine1, existing.AddressLine1),
		AddressLine2:       pickText(dto.AddressLine2, existing.AddressLine2),
		City:               pickText(dto.City, existing.City),
		State:              pickText(dto.State, existing.State),
		PostalCode:         pickText(dto.PostalCode, existing.PostalCode),
		Country:            pickText(dto.Country, existing.Country),
	})
	if err != nil {
		logger.Error("Failed to update event", "slug", slug, "error", err)
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to update event", "error": err.Error()})
		return
	}

	if err := tx.Commit(ctx); err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to commit update", "error": err.Error()})
		return
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Event updated successfully!",
		"data": utils.M{
			"event": updated,
		},
	})
}

// DeleteEventBySlug deletes an event by its slug.
func DeleteEventBySlug(wr *utils.HttpWriter, repo *repository.Queries) {
	logger := pkg.NewLogger()
	defer logger.Close()

	slug := utils.GetParam(wr.R, "slug")
	if slug == "" {
		wr.Status(http.StatusBadRequest).Json(utils.M{"message": "Event slug is required"})
		return
	}

	ctx := wr.R.Context()
	if _, err := repo.GetEventBySlug(ctx, slug); err != nil {
		if err == pgx.ErrNoRows {
			wr.Status(http.StatusNotFound).Json(utils.M{"message": "Event not found"})
			return
		}
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Database error", "error": err.Error()})
		return
	}

	if err := repo.DeleteEventBySlug(ctx, slug); err != nil {
		logger.Error("Failed to delete event", "slug", slug, "error", err)
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to delete event", "error": err.Error()})
		return
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Event deleted successfully!",
	})
}

// UpdateEventStatus updates the status of an event by slug (e.g. STARTED, COMPLETED, CANCELLED).
func UpdateEventStatus(wr *utils.HttpWriter, repo *repository.Queries, targetStatus repository.EventStatus, actionLabel string) {
	logger := pkg.NewLogger()
	defer logger.Close()

	slug := utils.GetParam(wr.R, "slug")
	if slug == "" {
		wr.Status(http.StatusBadRequest).Json(utils.M{"message": "Event slug is required"})
		return
	}

	ctx := wr.R.Context()
	updated, err := repo.UpdateEventStatusBySlug(ctx, repository.UpdateEventStatusBySlugParams{
		Slug:   slug,
		Status: targetStatus,
	})
	if err != nil {
		if err == pgx.ErrNoRows {
			wr.Status(http.StatusNotFound).Json(utils.M{"message": "Event not found"})
			return
		}
		logger.Error("Failed to update event status", "slug", slug, "status", targetStatus, "error", err)
		wr.Status(http.StatusInternalServerError).Json(utils.M{"message": "Failed to update event status", "error": err.Error()})
		return
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Event " + actionLabel + " successfully!",
		"data": utils.M{
			"event": updated,
		},
	})
}
