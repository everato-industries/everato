// Package matchmaking computes attendee compatibility using Jaccard similarity
// over skills and interests for smart event networking.
package matchmaking

import (
	"context"
	"math"
	"net/http"
	"sort"
	"strings"

	"github.com/google/uuid"
	"github.com/gorilla/mux"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/dtg-lucifer/everato/internal/db/repository"
	"github.com/dtg-lucifer/everato/internal/utils"
)

// ProfileDTO is the request body for updating an attendee's networking profile.
type ProfileDTO struct {
	Bio        string   `json:"bio"`
	Skills     []string `json:"skills"`
	Interests  []string `json:"interests"`
	LookingFor string   `json:"looking_for"`
}

// MatchResult represents a recommended networking match for an attendee.
type MatchResult struct {
	UserID            string   `json:"user_id"`
	Name              string   `json:"name"`
	Bio               string   `json:"bio"`
	Skills            []string `json:"skills"`
	Interests         []string `json:"interests"`
	LookingFor        string   `json:"looking_for"`
	SharedTags        []string `json:"shared_tags"`
	CompatibilityPct  int      `json:"compatibility_pct"`
}

// ComputeCompatibility calculates Jaccard similarity (%) and shared tags between two tag sets.
func ComputeCompatibility(aSkills, aInterests, bSkills, bInterests []string) (int, []string) {
	setA := make(map[string]struct{})
	for _, s := range append(aSkills, aInterests...) {
		norm := strings.ToLower(strings.TrimSpace(s))
		if norm != "" {
			setA[norm] = struct{}{}
		}
	}

	setB := make(map[string]struct{})
	for _, s := range append(bSkills, bInterests...) {
		norm := strings.ToLower(strings.TrimSpace(s))
		if norm != "" {
			setB[norm] = struct{}{}
		}
	}

	if len(setA) == 0 && len(setB) == 0 {
		return 0, []string{}
	}

	union := make(map[string]struct{})
	for k := range setA {
		union[k] = struct{}{}
	}
	var shared []string
	for k := range setB {
		union[k] = struct{}{}
		if _, ok := setA[k]; ok {
			shared = append(shared, k)
		}
	}
	sort.Strings(shared)

	if len(union) == 0 {
		return 0, shared
	}

	pct := int(math.Round((float64(len(shared)) / float64(len(union))) * 100))
	return pct, shared
}

// UpsertProfile handles PUT /api/v1/matchmaking/profile
func UpsertProfile(wr *utils.HttpWriter, repo *repository.Queries) {
	uidStr, _ := wr.R.Context().Value("uid").(string)
	userUUID := pgtype.UUID{}
	if err := userUUID.Scan(uidStr); err != nil {
		wr.Status(http.StatusUnauthorized).Json(utils.M{"error": "Unauthorized"})
		return
	}

	dto := &ProfileDTO{}
	if err := wr.ParseBody(dto); err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "Invalid request body"})
		return
	}
	if dto.Skills == nil {
		dto.Skills = []string{}
	}
	if dto.Interests == nil {
		dto.Interests = []string{}
	}

	profile, err := repo.UpsertAttendeeProfile(context.Background(), repository.UpsertAttendeeProfileParams{
		UserID:     userUUID,
		Bio:        dto.Bio,
		Skills:     dto.Skills,
		Interests:  dto.Interests,
		LookingFor: dto.LookingFor,
	})
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Failed to save profile"})
		return
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Networking profile updated",
		"data":    profile,
	})
}

// GetEventMatches handles GET /api/v1/matchmaking/events/{eventID}/matches
func GetEventMatches(wr *utils.HttpWriter, repo *repository.Queries) {
	vars := mux.Vars(wr.R)
	eventUUID := pgtype.UUID{}
	if err := eventUUID.Scan(vars["eventID"]); err != nil {
		wr.Status(http.StatusBadRequest).Json(utils.M{"error": "Invalid event ID"})
		return
	}

	uidStr, _ := wr.R.Context().Value("uid").(string)
	userUUID := pgtype.UUID{}
	if err := userUUID.Scan(uidStr); err != nil {
		wr.Status(http.StatusUnauthorized).Json(utils.M{"error": "Unauthorized"})
		return
	}

	ctx := context.Background()
	myProfile, err := repo.GetAttendeeProfile(ctx, userUUID)
	var mySkills, myInterests []string
	if err == nil {
		mySkills = myProfile.Skills
		myInterests = myProfile.Interests
	}

	attendees, err := repo.GetEventAttendeesWithProfiles(ctx, eventUUID)
	if err != nil {
		wr.Status(http.StatusInternalServerError).Json(utils.M{"error": "Failed to fetch attendees"})
		return
	}

	var matches []MatchResult
	for _, a := range attendees {
		otherID := uuid.UUID(a.UserID.Bytes).String()
		if otherID == uidStr {
			continue
		}
		pct, shared := ComputeCompatibility(mySkills, myInterests, a.Skills, a.Interests)
		matches = append(matches, MatchResult{
			UserID:           otherID,
			Name:             strings.TrimSpace(a.FirstName + " " + a.LastName),
			Bio:              a.Bio,
			Skills:           a.Skills,
			Interests:        a.Interests,
			LookingFor:       a.LookingFor,
			SharedTags:       shared,
			CompatibilityPct: pct,
		})
	}

	sort.Slice(matches, func(i, j int) bool {
		return matches[i].CompatibilityPct > matches[j].CompatibilityPct
	})

	if len(matches) > 10 {
		matches = matches[:10]
	}

	wr.Status(http.StatusOK).Json(utils.M{
		"message": "Attendee matches computed",
		"data":    matches,
	})
}
