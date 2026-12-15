package main

import (
	"context"
	"fmt"
	"log"
	"math/rand"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"golang.org/x/crypto/bcrypt"

	"github.com/dtg-lucifer/everato/internal/db/repository"
	"github.com/dtg-lucifer/everato/internal/services/certificate"
	"github.com/dtg-lucifer/everato/internal/services/ticket"
	"github.com/dtg-lucifer/everato/internal/utils"
	"github.com/dtg-lucifer/everato/pkg"
)

type seededSuperUserSpec struct {
	Username    string
	Name        string
	Email       string
	Password    string
	Role        string
	Permissions []string
	Notes       string
}

type seededUserSpec struct {
	FirstName  string
	LastName   string
	Email      string
	Password   string
	Verified   bool
	Bio        string
	Skills     []string
	Interests  []string
	LookingFor string
}

type seededEventSpec struct {
	Title       string
	Slug        string
	Description string
	Status      repository.EventStatus
	EventType   string
	Category    string
	City        string
	State       string
	Country     string
	StartOffset time.Duration
	Duration    time.Duration
	Surge       bool
	StakeAmount float64
}

var (
	firstNames = []string{
		"John", "Jane", "Michael", "Emma", "William", "Olivia", "James", "Sophia",
		"Robert", "Ava", "Thomas", "Isabella", "David", "Mia", "Richard", "Amelia",
		"Charles", "Harper", "Joseph", "Evelyn", "Daniel", "Abigail", "Matthew", "Emily",
	}
	lastNames = []string{
		"Smith", "Johnson", "Williams", "Brown", "Jones", "Miller", "Davis", "Garcia",
		"Rodriguez", "Wilson", "Martinez", "Anderson", "Taylor", "Thomas", "Moore",
		"Martin", "Jackson", "Thompson", "White", "Lopez", "Lee", "Harris", "Clark",
	}
	domains       = []string{"gmail.com", "outlook.com", "protonmail.com", "mail.com"}
	eventTypes    = []string{"CONFERENCE", "WORKSHOP", "SEMINAR", "FESTIVAL", "EXPO", "MEETUP", "COMPETITION"}
	categories    = []string{"TECHNOLOGY", "MUSIC", "ART", "BUSINESS", "EDUCATION", "HEALTH"}
	cities        = []string{"Bengaluru", "Mumbai", "New Delhi", "Hyderabad", "Pune", "San Francisco", "London"}
	states        = []string{"KA", "MH", "DL", "TS", "MH", "CA", "UK"}
	organizations = []string{"Everato Labs", "Open Source India", "Cloud Native Guild", "Campus Builders"}
)

func hashPassword(password string) (string, error) {
	hashedBytes, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return "", err
	}
	return string(hashedBytes), nil
}

func newPgUUID() pgtype.UUID {
	u := uuid.New()
	return pgtype.UUID{Bytes: [16]byte(u), Valid: true}
}

func upsertSuperUsers(ctx context.Context, conn *pgx.Conn) ([]repository.SuperUser, []seededSuperUserSpec, error) {
	specs := []seededSuperUserSpec{
		{
			Username: "superadmin",
			Name:     "Root Super Admin",
			Email:    "superadmin@everato.org",
			Password: "SuperAdmin@2026",
			Role:     "SUPER_ADMIN",
			Permissions: []string{
				"MANAGE_EVENTS", "CREATE_EVENT", "EDIT_EVENT", "DELETE_EVENT", "VIEW_EVENT",
				"MANAGE_BOOKINGS", "CREATE_BOOKING", "EDIT_BOOKING", "DELETE_BOOKING", "VIEW_BOOKING",
				"MANAGE_USERS", "VIEW_REPORTS",
			},
			Notes: "Full platform & RBAC control",
		},
		{
			Username: "events_admin",
			Name:     "Events Operations Admin",
			Email:    "events.admin@everato.org",
			Password: "EventsAdmin@2026",
			Role:     "ADMIN",
			Permissions: []string{
				"MANAGE_EVENTS", "CREATE_EVENT", "EDIT_EVENT", "DELETE_EVENT", "VIEW_EVENT",
				"VIEW_BOOKING", "VIEW_REPORTS",
			},
			Notes: "Full event lifecycle & analytics",
		},
		{
			Username: "gate_admin",
			Name:     "Gate & Bookings Coordinator",
			Email:    "gate.admin@everato.org",
			Password: "GateAdmin@2026",
			Role:     "ADMIN",
			Permissions: []string{
				"VIEW_EVENT", "MANAGE_BOOKINGS", "EDIT_BOOKING", "VIEW_BOOKING", "VIEW_REPORTS",
			},
			Notes: "Gate QR check-in & booking confirmation",
		},
		{
			Username:    "content_editor",
			Name:        "Event Content Editor",
			Email:       "editor@everato.org",
			Password:    "Editor@2026",
			Role:        "EDITOR",
			Permissions: []string{"CREATE_EVENT", "EDIT_EVENT", "VIEW_EVENT"},
			Notes:       "Create & edit event listings only",
		},
		{
			Username:    "reports_analyst",
			Name:        "Read-Only Analyst",
			Email:       "analyst@everato.org",
			Password:    "Analyst@2026",
			Role:        "EDITOR",
			Permissions: []string{"VIEW_EVENT", "VIEW_BOOKING", "VIEW_REPORTS"},
			Notes:       "Read-only visibility for reports",
		},
	}

	var result []repository.SuperUser
	for _, s := range specs {
		hashed, err := hashPassword(s.Password)
		if err != nil {
			return nil, nil, err
		}

		var su repository.SuperUser
		var roleStr string
		var permStrs []string
		err = conn.QueryRow(ctx, `
			INSERT INTO super_users (username, name, email, password, role, permissions, verified)
			VALUES ($1, $2, $3, $4, $5::SUPER_USER_ROLE, $6::PERMISSIONS[], TRUE)
			ON CONFLICT (email) DO UPDATE SET
				username = EXCLUDED.username,
				name = EXCLUDED.name,
				password = EXCLUDED.password,
				role = EXCLUDED.role,
				permissions = EXCLUDED.permissions,
				verified = TRUE,
				updated_at = CURRENT_TIMESTAMP
			RETURNING id, email, password, role::text, permissions::text[], created_at, updated_at, username, name, verified
		`, s.Username, s.Name, s.Email, hashed, s.Role, s.Permissions).Scan(
			&su.ID, &su.Email, &su.Password, &roleStr, &permStrs,
			&su.CreatedAt, &su.UpdatedAt, &su.Username, &su.Name, &su.Verified,
		)
		su.Role = repository.SuperUserRole(roleStr)
		for _, p := range permStrs {
			su.Permissions = append(su.Permissions, repository.Permissions(p))
		}
		if err != nil {
			return nil, nil, fmt.Errorf("upsert super user %s: %w", s.Email, err)
		}
		result = append(result, su)
	}
	return result, specs, nil
}

func seedUsers(ctx context.Context, repo *repository.Queries, conn *pgx.Conn) ([]repository.User, []seededUserSpec, error) {
	specs := []seededUserSpec{
		{
			FirstName:  "Alex",
			LastName:   "Rivera",
			Email:      "demo@everato.org",
			Password:   "demo1234",
			Verified:   true,
			Bio:        "Full-stack Go & React builder exploring distributed systems and AI agents.",
			Skills:     []string{"Go", "React", "PostgreSQL", "Docker"},
			Interests:  []string{"Hackathons", "Systems", "AI Agents"},
			LookingFor: "Co-builders for weekend hackathons",
		},
		{
			FirstName:  "Priya",
			LastName:   "Sharma",
			Email:      "attendee1@everato.org",
			Password:   "Attendee@2026",
			Verified:   true,
			Bio:        "Product designer and frontend engineer focused on accessible event tools.",
			Skills:     []string{"TypeScript", "React", "Figma", "TailwindCSS"},
			Interests:  []string{"Design Systems", "Hackathons", "Community"},
			LookingFor: "Backend engineers for open-source projects",
		},
		{
			FirstName:  "Rohan",
			LastName:   "Verma",
			Email:      "attendee2@everato.org",
			Password:   "Attendee@2026",
			Verified:   true,
			Bio:        "ML & LangChain developer building tool-using Gemini workflows.",
			Skills:     []string{"Python", "FastAPI", "LangChain", "PostgreSQL"},
			Interests:  []string{"AI Agents", "LLMs", "Cloud Native"},
			LookingFor: "Founders and AI collaborators",
		},
		{
			FirstName:  "Samir",
			LastName:   "Patel",
			Email:      "unverified@everato.org",
			Password:   "Unverified@2026",
			Verified:   false,
			Bio:        "CS student attending first campus tech summit.",
			Skills:     []string{"Python", "Linux"},
			Interests:  []string{"Open Source", "Workshops"},
			LookingFor: "Mentors and study groups",
		},
	}

	var users []repository.User
	for _, s := range specs {
		hashed, err := hashPassword(s.Password)
		if err != nil {
			return nil, nil, err
		}
		var u repository.User
		err = conn.QueryRow(ctx, `
			INSERT INTO users (first_name, last_name, email, password, verified)
			VALUES ($1, $2, $3, $4, $5)
			ON CONFLICT (email) DO UPDATE SET
				first_name = EXCLUDED.first_name,
				last_name = EXCLUDED.last_name,
				password = EXCLUDED.password,
				verified = EXCLUDED.verified,
				updated_at = CURRENT_TIMESTAMP
			RETURNING id, first_name, last_name, email, password, verified, created_at, updated_at
		`, s.FirstName, s.LastName, s.Email, hashed, s.Verified).Scan(
			&u.ID, &u.FirstName, &u.LastName, &u.Email, &u.Password, &u.Verified, &u.CreatedAt, &u.UpdatedAt,
		)
		if err != nil {
			return nil, nil, fmt.Errorf("upsert user %s: %w", s.Email, err)
		}
		_, _ = repo.UpsertAttendeeProfile(ctx, repository.UpsertAttendeeProfileParams{
			UserID:     u.ID,
			Bio:        s.Bio,
			Skills:     s.Skills,
			Interests:  s.Interests,
			LookingFor: s.LookingFor,
		})
		users = append(users, u)
	}

	r := rand.New(rand.NewSource(time.Now().UnixNano()))
	for i := 0; i < 12; i++ {
		fn := firstNames[r.Intn(len(firstNames))]
		ln := lastNames[r.Intn(len(lastNames))]
		email := strings.ToLower(fmt.Sprintf("%s.%s.%d@%s", fn, ln, r.Intn(9000)+1000, domains[r.Intn(len(domains))]))
		hashed, err := hashPassword("EveratoUser@2026")
		if err != nil {
			continue
		}
		u, err := repo.CreateUser(ctx, repository.CreateUserParams{
			FirstName: fn,
			LastName:  ln,
			Email:     email,
			Password:  hashed,
		})
		if err != nil {
			continue
		}
		_, _ = repo.VerifyUser(ctx, u.ID)
		_, _ = repo.UpsertAttendeeProfile(ctx, repository.UpsertAttendeeProfileParams{
			UserID:     u.ID,
			Bio:        fmt.Sprintf("%s %s — community member and builder.", fn, ln),
			Skills:     []string{"Go", "TypeScript", "AI"},
			Interests:  []string{"Systems", "Hackathons"},
			LookingFor: "Networking and learning",
		})
		users = append(users, u)
	}

	return users, specs, nil
}

func seedEvents(ctx context.Context, repo *repository.Queries, conn *pgx.Conn, admins []repository.SuperUser) ([]repository.Event, error) {
	now := time.Now()
	showcase := []seededEventSpec{
		{
			Title:       "Global AI & Systems Summit 2026",
			Slug:        "global-ai-systems-summit-2026",
			Description: "Flagship conference on distributed systems, Go microservices, and LangChain + Gemini AI agents.",
			Status:      repository.EventStatusSTARTED,
			EventType:   "CONFERENCE",
			Category:    "TECHNOLOGY",
			City:        "Bengaluru",
			State:       "KA",
			Country:     "India",
			StartOffset: 24 * time.Hour,
			Duration:    8 * time.Hour,
			Surge:       true,
			StakeAmount: 0,
		},
		{
			Title:       "Everato Cloud Native Workshop",
			Slug:        "everato-cloud-native-workshop",
			Description: "Hands-on workshop covering single-binary Go deployments, SQLC, PostgreSQL tuning, and SSE hubs.",
			Status:      repository.EventStatusSTARTED,
			EventType:   "WORKSHOP",
			Category:    "EDUCATION",
			City:        "Hyderabad",
			State:       "TS",
			Country:     "India",
			StartOffset: 72 * time.Hour,
			Duration:    5 * time.Hour,
			Surge:       false,
			StakeAmount: 10,
		},
		{
			Title:       "FinTech Builders Hackathon 2026",
			Slug:        "fintech-builders-hackathon-2026",
			Description: "36-hour product hackathon with sponsor booths, live Q&A mentoring, and verifiable certificates.",
			Status:      repository.EventStatusSTARTED,
			EventType:   "COMPETITION",
			Category:    "BUSINESS",
			City:        "Mumbai",
			State:       "MH",
			Country:     "India",
			StartOffset: 120 * time.Hour,
			Duration:    36 * time.Hour,
			Surge:       true,
			StakeAmount: 20,
		},
		{
			Title:       "Open Source Security Conf 2026",
			Slug:        "open-source-security-conf-2026",
			Description: "Deep-dive seminar on HMAC-SHA256 ticketing, RBAC hardening, and zero-trust APIs.",
			Status:      repository.EventStatusCREATED,
			EventType:   "SEMINAR",
			Category:    "TECHNOLOGY",
			City:        "New Delhi",
			State:       "DL",
			Country:     "India",
			StartOffset: 14 * 24 * time.Hour,
			Duration:    6 * time.Hour,
			Surge:       false,
			StakeAmount: 0,
		},
		{
			Title:       "Campus Design & Product Sprint",
			Slug:        "campus-design-product-sprint",
			Description: "Interactive design sprint for student builders creating accessible community software.",
			Status:      repository.EventStatusCREATED,
			EventType:   "WORKSHOP",
			Category:    "ART",
			City:        "Pune",
			State:       "MH",
			Country:     "India",
			StartOffset: 21 * 24 * time.Hour,
			Duration:    4 * time.Hour,
			Surge:       false,
			StakeAmount: 0,
		},
		{
			Title:       "Winter Go & PostgreSQL Bootcamp",
			Slug:        "winter-go-postgresql-bootcamp",
			Description: "Completed intensive bootcamp on type-safe SQL with SQLC and high-concurrency Go APIs.",
			Status:      repository.EventStatusCOMPLETED,
			EventType:   "WORKSHOP",
			Category:    "TECHNOLOGY",
			City:        "Bengaluru",
			State:       "KA",
			Country:     "India",
			StartOffset: -15 * 24 * time.Hour,
			Duration:    8 * time.Hour,
			Surge:       false,
			StakeAmount: 0,
		},
		{
			Title:       "DevOps Observability Day",
			Slug:        "devops-observability-day",
			Description: "Completed summit on Prometheus, Grafana, structured logging, and production reliability.",
			Status:      repository.EventStatusCOMPLETED,
			EventType:   "CONFERENCE",
			Category:    "TECHNOLOGY",
			City:        "San Francisco",
			State:       "CA",
			Country:     "USA",
			StartOffset: -30 * 24 * time.Hour,
			Duration:    7 * time.Hour,
			Surge:       false,
			StakeAmount: 0,
		},
		{
			Title:       "Legacy Monolith Migration Meetup",
			Slug:        "legacy-monolith-migration-meetup",
			Description: "Cancelled community meetup (rescheduled into the Cloud Native Workshop).",
			Status:      repository.EventStatusCANCELLED,
			EventType:   "MEETUP",
			Category:    "TECHNOLOGY",
			City:        "London",
			State:       "UK",
			Country:     "UK",
			StartOffset: 5 * 24 * time.Hour,
			Duration:    3 * time.Hour,
			Surge:       false,
			StakeAmount: 0,
		},
	}

	var events []repository.Event
	for idx, spec := range showcase {
		admin := admins[idx%len(admins)]
		start := now.Add(spec.StartOffset)
		end := start.Add(spec.Duration)

		var lat, lng, stakeNum pgtype.Numeric
		_ = lat.Scan("12.9716")
		_ = lng.Scan("77.5946")
		_ = stakeNum.Scan(fmt.Sprintf("%.2f", spec.StakeAmount))

		existing, err := repo.GetEventBySlug(ctx, spec.Slug)
		if err == nil {
			_, _ = repo.UpdateEventStatusBySlug(ctx, repository.UpdateEventStatusBySlugParams{
				Slug:   spec.Slug,
				Status: spec.Status,
			})
			events = append(events, existing)
			continue
		}

		ev, err := repo.CreateEvent(ctx, repository.CreateEventParams{
			Title:                spec.Title,
			Description:          spec.Description,
			Slug:                 spec.Slug,
			Banner:               "",
			Icon:                 "",
			AdminID:              admin.ID,
			StartTime:            pgtype.Timestamptz{Time: start, Valid: true},
			EndTime:              pgtype.Timestamptz{Time: end, Valid: true},
			Location:             pgtype.Text{String: fmt.Sprintf("%s Convention Center", spec.City), Valid: true},
			TotalSeats:           300,
			AvailableSeats:       280,
			Status:               spec.Status,
			OrganizerName:        pgtype.Text{String: admin.Name, Valid: true},
			OrganizerEmail:       pgtype.Text{String: admin.Email, Valid: true},
			OrganizerPhone:       pgtype.Text{String: "+91-98000-00001", Valid: true},
			Organization:         pgtype.Text{String: organizations[idx%len(organizations)], Valid: true},
			ContactEmail:         pgtype.Text{String: admin.Email, Valid: true},
			ContactPhone:         pgtype.Text{String: "+91-98000-00001", Valid: true},
			RefundPolicy:         pgtype.Text{String: "Full refund available up to 48 hours before event start.", Valid: true},
			TermsAndConditions:   pgtype.Text{String: "Bring your HMAC-signed QR ticket for gate check-in.", Valid: true},
			EventType:            pgtype.Text{String: spec.EventType, Valid: true},
			Category:             pgtype.Text{String: spec.Category, Valid: true},
			MaxTicketsPerUser:    pgtype.Int4{Int32: 5, Valid: true},
			BookingStartTime:     pgtype.Timestamptz{Time: now.Add(-7 * 24 * time.Hour), Valid: true},
			BookingEndTime:       pgtype.Timestamptz{Time: end, Valid: true},
			Tags:                 []string{spec.Category, spec.EventType, spec.City},
			WebsiteUrl:           pgtype.Text{String: "https://everato.org", Valid: true},
			VenueName:            pgtype.Text{String: fmt.Sprintf("%s Convention Center", spec.City), Valid: true},
			City:                 pgtype.Text{String: spec.City, Valid: true},
			State:                pgtype.Text{String: spec.State, Valid: true},
			Country:              pgtype.Text{String: spec.Country, Valid: true},
			Latitude:             lat,
			Longitude:            lng,
		})
		if err != nil {
			return nil, fmt.Errorf("create showcase event %s: %w", spec.Slug, err)
		}
		_, _ = conn.Exec(ctx, `
			UPDATE events SET surge_enabled = $2, surge_multiplier = $3, stake_amount = $4 WHERE id = $1
		`, ev.ID, spec.Surge, 1.00, stakeNum)
		events = append(events, ev)
	}

	// Add 8 additional varied random events across all 4 states
	r := rand.New(rand.NewSource(time.Now().UnixNano()))
	allStatuses := []repository.EventStatus{
		repository.EventStatusSTARTED,
		repository.EventStatusCREATED,
		repository.EventStatusCOMPLETED,
		repository.EventStatusCANCELLED,
	}
	for i := 0; i < 8; i++ {
		cityIdx := i % len(cities)
		status := allStatuses[i%len(allStatuses)]
		cat := categories[i%len(categories)]
		evType := eventTypes[i%len(eventTypes)]
		title := fmt.Sprintf("%s %s Forum %d", cities[cityIdx], strings.Title(strings.ToLower(cat)), 2026)
		slug := fmt.Sprintf("seed-%s-%s-%d", strings.ToLower(cities[cityIdx]), strings.ToLower(cat), r.Intn(9000)+1000)
		slug = strings.ReplaceAll(slug, " ", "-")

		start := now.Add(time.Duration((i+2)*48) * time.Hour)
		if status == repository.EventStatusCOMPLETED {
			start = now.Add(-time.Duration((i+3)*48) * time.Hour)
		}
		end := start.Add(6 * time.Hour)
		admin := admins[i%len(admins)]

		var lat, lng pgtype.Numeric
		_ = lat.Scan("19.0760")
		_ = lng.Scan("72.8777")

		ev, err := repo.CreateEvent(ctx, repository.CreateEventParams{
			Title:              title,
			Description:        fmt.Sprintf("Community %s bringing together builders in %s.", strings.ToLower(evType), cities[cityIdx]),
			Slug:               slug,
			Banner:             "",
			Icon:               "",
			AdminID:            admin.ID,
			StartTime:          pgtype.Timestamptz{Time: start, Valid: true},
			EndTime:            pgtype.Timestamptz{Time: end, Valid: true},
			Location:           pgtype.Text{String: fmt.Sprintf("%s Innovation Hub", cities[cityIdx]), Valid: true},
			TotalSeats:         200,
			AvailableSeats:     180,
			Status:             status,
			OrganizerName:      pgtype.Text{String: admin.Name, Valid: true},
			OrganizerEmail:     pgtype.Text{String: admin.Email, Valid: true},
			Organization:       pgtype.Text{String: organizations[i%len(organizations)], Valid: true},
			EventType:          pgtype.Text{String: evType, Valid: true},
			Category:           pgtype.Text{String: cat, Valid: true},
			MaxTicketsPerUser:  pgtype.Int4{Int32: 4, Valid: true},
			BookingStartTime:   pgtype.Timestamptz{Time: now.Add(-72 * time.Hour), Valid: true},
			BookingEndTime:     pgtype.Timestamptz{Time: end, Valid: true},
			Tags:               []string{cat, evType, cities[cityIdx]},
			VenueName:          pgtype.Text{String: fmt.Sprintf("%s Innovation Hub", cities[cityIdx]), Valid: true},
			City:               pgtype.Text{String: cities[cityIdx], Valid: true},
			State:              pgtype.Text{String: states[cityIdx], Valid: true},
			Country:            pgtype.Text{String: "India", Valid: true},
			Latitude:           lat,
			Longitude:          lng,
		})
		if err == nil {
			events = append(events, ev)
		}
	}

	return events, nil
}

func seedRelatedTables(
	ctx context.Context,
	repo *repository.Queries,
	conn *pgx.Conn,
	admins []repository.SuperUser,
	users []repository.User,
	events []repository.Event,
	hmacSecret string,
) (couponsOut []string, boothsOut []string, certsOut []string) {
	if len(events) == 0 || len(users) == 0 || len(admins) == 0 {
		return
	}

	for i, ev := range events {
		// 1. Ticket Types
		tts, _ := repo.GetTicketTypesByEventID(ctx, ev.ID)
		if len(tts) == 0 {
			_, _ = repo.CreateTicketType(ctx, repository.CreateTicketTypeParams{
				Name:             "Free Community Pass",
				EventID:          ev.ID,
				Price:            0.00,
				AvailableTickets: 100,
			})
			_, _ = repo.CreateTicketType(ctx, repository.CreateTicketTypeParams{
				Name:             "General Admission",
				EventID:          ev.ID,
				Price:            29.00,
				AvailableTickets: 120,
			})
			_, _ = repo.CreateTicketType(ctx, repository.CreateTicketTypeParams{
				Name:             "VIP All-Access",
				EventID:          ev.ID,
				Price:            99.00,
				AvailableTickets: 40,
			})
			tts, _ = repo.GetTicketTypesByEventID(ctx, ev.ID)
		}

		// 2. Coupons
		if i < 6 {
			existingCoupons, _ := repo.GetCouponsByEventID(ctx, ev.ID)
			if len(existingCoupons) == 0 {
				code := fmt.Sprintf("EVERATO%d", (i+1)*10)
				if i == 0 {
					code = "WELCOME20"
				}
				c, err := repo.CreateCoupon(ctx, repository.CreateCouponParams{
					EventID:            ev.ID,
					Code:               code,
					DiscountPercentage: 20,
					ValidFrom:          pgtype.Timestamptz{Time: time.Now().AddDate(0, 0, -5), Valid: true},
					ValidUntil:         pgtype.Timestamptz{Time: time.Now().AddDate(0, 2, 0), Valid: true},
					UsageLimit:         100,
				})
				if err == nil {
					couponsOut = append(couponsOut, fmt.Sprintf("%s (%s)", c.Code, ev.Slug))
				}
			}
		}

		// 3. Bookings, BookingTickets, HMAC-Signed Tickets, Attendance, Certificates & Stake Escrows
		if i < 6 && len(tts) > 0 {
			for uIdx := 0; uIdx < 3 && uIdx < len(users); uIdx++ {
				u := users[uIdx]
				existingCount, _ := repo.GetUserBookingCountForEvent(ctx, repository.GetUserBookingCountForEventParams{
					UserID:  u.ID,
					EventID: ev.ID,
				})
				if existingCount > 0 {
					continue
				}
				tt := tts[(i+uIdx)%len(tts)]
				status := repository.BookingStatusCONFIRMED
				if uIdx == 2 && i%2 == 1 {
					status = repository.BookingStatusPENDINGPAYMENT
				}
				certCode := seedBookingFlow(ctx, repo, conn, u, ev, tt, admins[0], status, hmacSecret)
				if certCode != "" {
					certsOut = append(certsOut, fmt.Sprintf("%s (%s — %s)", certCode, ev.Slug, u.Email))
				}
			}
		}

		// 4. Live Pulse Q&A + Upvotes + Booths + Booth Visits for first 4 events
		if i < 4 {
			existingQ, _ := repo.GetEventQuestions(ctx, ev.ID)
			if len(existingQ) == 0 {
				q1, err1 := repo.CreateEventQuestion(ctx, repository.CreateEventQuestionParams{
					EventID:    ev.ID,
					UserID:     users[0].ID,
					AuthorName: users[0].FirstName + " " + users[0].LastName,
					Question:   "Will the session recordings and architecture slides be shared after the talk?",
				})
				if err1 == nil {
					_, _ = repo.MarkQuestionAnswered(ctx, q1.ID)
					_ = repo.AddQuestionUpvote(ctx, repository.AddQuestionUpvoteParams{QuestionID: q1.ID, UserID: users[1].ID})
					_, _ = repo.IncrementQuestionUpvoteCount(ctx, q1.ID)
				}
				q2, err2 := repo.CreateEventQuestion(ctx, repository.CreateEventQuestionParams{
					EventID:    ev.ID,
					UserID:     users[1%len(users)].ID,
					AuthorName: users[1%len(users)].FirstName + " " + users[1%len(users)].LastName,
					Question:   "How does Everato handle offline gate check-in fallback when venue Wi-Fi drops?",
				})
				if err2 == nil {
					_ = repo.AddQuestionUpvote(ctx, repository.AddQuestionUpvoteParams{QuestionID: q2.ID, UserID: users[0].ID})
					_, _ = repo.IncrementQuestionUpvoteCount(ctx, q2.ID)
				}
			}

			existingBooths, _ := repo.GetEventBooths(ctx, ev.ID)
			if len(existingBooths) == 0 {
				bSpecs := []struct {
					Name   string
					Desc   string
					Points int32
				}{
					{"Everato Core & Go Booth", "Explore single-binary architecture and SQLC queries.", 25},
					{"AI Copilot & Gemini Lab", "Try live natural-language event creation via SSE.", 30},
				}
				for bIdx, bs := range bSpecs {
					token := fmt.Sprintf("BOOTH-%s-%02d", strings.ToUpper(uuid.UUID(ev.ID.Bytes).String()[:6]), bIdx+1)
					booth, bErr := repo.CreateEventBooth(ctx, repository.CreateEventBoothParams{
						EventID:     ev.ID,
						Name:        bs.Name,
						Description: bs.Desc,
						Points:      bs.Points,
						QrToken:     token,
					})
					if bErr == nil {
						boothsOut = append(boothsOut, fmt.Sprintf("%s (%s — %d pts)", booth.QrToken, ev.Slug, booth.Points))
						// Record a booth visit for demo user on first booth
						if bIdx == 0 {
							_, _ = repo.RecordBoothVisit(ctx, repository.RecordBoothVisitParams{
								BoothID:      booth.ID,
								EventID:      ev.ID,
								UserID:       users[0].ID,
								PointsEarned: booth.Points,
							})
						}
					}
				}
			} else if len(existingBooths) > 0 {
				_, _ = repo.RecordBoothVisit(ctx, repository.RecordBoothVisitParams{
					BoothID:      existingBooths[0].ID,
					EventID:      ev.ID,
					UserID:       users[0].ID,
					PointsEarned: existingBooths[0].Points,
				})
			}
		}
	}

	// Ensure at least one stake_escrows record exists for stake-enabled events
	_, _ = conn.Exec(ctx, `
		INSERT INTO stake_escrows (booking_id, event_id, user_id, amount, status)
		SELECT b.id, b.event_id, b.user_id, e.stake_amount, 'HELD'
		FROM bookings b
		JOIN events e ON e.id = b.event_id
		WHERE e.stake_amount > 0
		ON CONFLICT (booking_id) DO NOTHING
	`)

	// Ensure booth_visits is populated for seeded booths
	_, _ = conn.Exec(ctx, `
		INSERT INTO booth_visits (booth_id, event_id, user_id, points_earned)
		SELECT b.id, b.event_id, $1, b.points
		FROM event_booths b
		ON CONFLICT (booth_id, user_id) DO NOTHING
	`, users[0].ID)

	return
}

func seedBookingFlow(
	ctx context.Context,
	repo *repository.Queries,
	conn *pgx.Conn,
	u repository.User,
	ev repository.Event,
	tt repository.TicketType,
	admin repository.SuperUser,
	status repository.BookingStatus,
	hmacSecret string,
) string {
	bID := newPgUUID()
	var totalNum, discNum, finalNum pgtype.Numeric
	_ = totalNum.Scan(fmt.Sprintf("%.2f", tt.Price))
	_ = discNum.Scan("0.00")
	_ = finalNum.Scan(fmt.Sprintf("%.2f", tt.Price))

	booking, err := repo.CreateBooking(ctx, repository.CreateBookingParams{
		ID:             bID,
		UserID:         u.ID,
		EventID:        ev.ID,
		TotalAmount:    totalNum,
		Status:         status,
		CouponCode:     pgtype.Text{Valid: false},
		DiscountAmount: discNum,
		FinalAmount:    finalNum,
	})
	if err != nil {
		return ""
	}

	_, _ = repo.CreateBookingTicket(ctx, repository.CreateBookingTicketParams{
		ID:           newPgUUID(),
		BookingID:    booking.ID,
		TicketTypeID: tt.ID,
		Quantity:     1,
		PricePerUnit: totalNum,
		Subtotal:     finalNum,
	})

	// Create stake escrow if event has stake_amount > 0
	var stakeFloat float64
	_ = conn.QueryRow(ctx, `SELECT stake_amount::float8 FROM events WHERE id = $1`, ev.ID).Scan(&stakeFloat)
	if stakeFloat > 0 {
		var sNum pgtype.Numeric
		_ = sNum.Scan(fmt.Sprintf("%.2f", stakeFloat))
		_, _ = repo.CreateStakeEscrow(ctx, repository.CreateStakeEscrowParams{
			BookingID: booking.ID,
			EventID:   ev.ID,
			UserID:    u.ID,
			Amount:    sNum,
		})
	}

	if status != repository.BookingStatusCONFIRMED {
		return ""
	}

	tID := newPgUUID()
	tidStr := uuid.UUID(tID.Bytes).String()
	bidStr := uuid.UUID(booking.ID.Bytes).String()
	eidStr := uuid.UUID(ev.ID.Bytes).String()
	uidStr := uuid.UUID(u.ID.Bytes).String()
	ticketNum := fmt.Sprintf("EVT-%s", strings.ToUpper(tidStr[:8]))

	qrData, err := ticket.BuildSignedQRData(tidStr, bidStr, eidStr, uidStr, ticketNum, hmacSecret)
	if err != nil {
		return ""
	}

	createdTicket, err := repo.CreateTicket(ctx, repository.CreateTicketParams{
		ID:           tID,
		BookingID:    booking.ID,
		TicketTypeID: tt.ID,
		TicketNumber: ticketNum,
		QrCodeData:   qrData,
		QrCodeImage:  pgtype.Text{Valid: false},
	})
	if err != nil {
		return ""
	}

	// Mark tickets on COMPLETED events or demo user's first STARTED event as checked in + issue certificate
	if ev.Status == repository.EventStatusCOMPLETED || (ev.Status == repository.EventStatusSTARTED && u.Email == "demo@everato.org") {
		_, _ = repo.MarkTicketCheckedIn(ctx, createdTicket.ID)
		_, _ = repo.CreateAttendance(ctx, repository.CreateAttendanceParams{
			TicketID:    createdTicket.ID,
			EventID:     ev.ID,
			CheckedInBy: admin.ID,
			Location:    pgtype.Text{String: "Main Entrance Gate A", Valid: true},
			DeviceInfo:  pgtype.Text{String: "Everato Seed Script", Valid: true},
		})
		cert, certErr := certificate.IssueCertificateForTicket(ctx, repo, createdTicket.ID, hmacSecret)
		if certErr == nil && cert != nil {
			return cert.CertCode
		}
	}
	return ""
}

func writeCredsMarkdown(
	superSpecs []seededSuperUserSpec,
	userSpecs []seededUserSpec,
	coupons []string,
	booths []string,
	certs []string,
) error {
	wd, err := os.Getwd()
	if err != nil {
		return err
	}
	credsPath := filepath.Join(wd, "CREDS.md")

	var b strings.Builder
	b.WriteString("# Everato Seeded Credentials\n\n")
	b.WriteString(fmt.Sprintf("Generated by `internal/db/seed/main.go` on `%s`.\n\n", time.Now().Format(time.RFC3339)))

	b.WriteString("## Admin & Staff Accounts (`/www/admin`)\n\n")
	b.WriteString("| Role | Email | Password | Permissions | Notes |\n")
	b.WriteString("| --- | --- | --- | --- | --- |\n")
	for _, s := range superSpecs {
		b.WriteString(fmt.Sprintf("| `%s` | `%s` | `%s` | `%s` | %s |\n",
			s.Role, s.Email, s.Password, strings.Join(s.Permissions, ", "), s.Notes))
	}

	b.WriteString("\n## Attendee Accounts (`/www/auth/login`)\n\n")
	b.WriteString("| Name | Email | Password | Verified | Notes |\n")
	b.WriteString("| --- | --- | --- | --- | --- |\n")
	for _, u := range userSpecs {
		note := "Verified attendee with QR passes & matchmaking profile"
		if !u.Verified {
			note = "Unverified attendee account for verification testing"
		}
		b.WriteString(fmt.Sprintf("| %s %s | `%s` | `%s` | `%v` | %s |\n",
			u.FirstName, u.LastName, u.Email, u.Password, u.Verified, note))
	}

	if len(coupons) > 0 {
		b.WriteString("\n## Seeded Coupon Codes\n\n")
		for _, c := range coupons {
			b.WriteString(fmt.Sprintf("- `%s`\n", c))
		}
	}

	if len(booths) > 0 {
		b.WriteString("\n## Seeded Booth QR Tokens\n\n")
		for _, bt := range booths {
			b.WriteString(fmt.Sprintf("- `%s`\n", bt))
		}
	}

	if len(certs) > 0 {
		b.WriteString("\n## Seeded Verifiable Certificates (`/www/verify`)\n\n")
		for _, ct := range certs {
			b.WriteString(fmt.Sprintf("- `%s`\n", ct))
		}
	}

	return os.WriteFile(credsPath, []byte(b.String()), 0644)
}

func main() {
	logger := pkg.NewLogger()
	defer logger.Close()
	logger.StdoutLogger.Info("Starting comprehensive database seed")

	dbURL := utils.GetEnv("DB_URL", "postgres://piush:root_access@localhost:5432/everato?sslmode=disable")
	hmacSecret := utils.GetEnv("JWT_SECRET", "SUPER_SECRET_KEY")

	conn, err := pgx.Connect(context.Background(), dbURL)
	if err != nil {
		logger.StdoutLogger.Error("Failed to connect to database", "error", err.Error())
		log.Fatalf("Failed to connect to database: %v", err)
	}
	defer conn.Close(context.Background())

	ctx := context.Background()
	repo := repository.New(conn)

	admins, superSpecs, err := upsertSuperUsers(ctx, conn)
	if err != nil {
		log.Fatalf("Failed to seed super users: %v", err)
	}
	logger.StdoutLogger.Info("Seeded super users with RBAC permissions", "count", len(admins))

	users, userSpecs, err := seedUsers(ctx, repo, conn)
	if err != nil {
		log.Fatalf("Failed to seed users: %v", err)
	}
	logger.StdoutLogger.Info("Seeded attendee users & matchmaking profiles", "count", len(users))

	events, err := seedEvents(ctx, repo, conn, admins)
	if err != nil {
		log.Fatalf("Failed to seed events: %v", err)
	}
	logger.StdoutLogger.Info("Seeded events across CREATED, STARTED, COMPLETED, CANCELLED states", "count", len(events))

	coupons, booths, certs := seedRelatedTables(ctx, repo, conn, admins, users, events, hmacSecret)
	logger.StdoutLogger.Info("Seeded bookings, HMAC QR tickets, attendance, Q&A, booths, certificates & escrows")

	if err := writeCredsMarkdown(superSpecs, userSpecs, coupons, booths, certs); err != nil {
		log.Fatalf("Failed to write CREDS.md: %v", err)
	}
	logger.StdoutLogger.Info("Wrote seeded credentials to CREDS.md")
}
