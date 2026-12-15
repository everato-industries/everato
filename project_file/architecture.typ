#import "template.typ": shot16_9

= System Architecture and Implementation <architecture>

== Overview

Everato follows a modern, layered architecture that separates concerns and promotes maintainability, testability, and scalability. The core Go binary embeds the React 19 frontend and communicates with PostgreSQL via `pgxpool` and SQLC, while an optional Python FastAPI + LangChain microservice provides streamed AI event orchestration via Google Gemini Flash.

#figure(
  image("assets/diagrams/system_architecture.png", width: 100%),
  caption: [Everato Full-Stack System Architecture (Go Core, React UI, Live Pulse SSE & Python AI Copilot)],
)

== Backend Architecture

=== Layered Architecture

The backend is organized into distinct layers:

*1. Handler Layer (HTTP)*
- Receives HTTP requests
- Validates input
- Calls service layer
- Returns HTTP responses
- Handles request/response serialization

*2. Service Layer (Business Logic)*
- Implements core business rules
- Orchestrates repository operations
- Handles transactions
- Enforces authorization rules
- Processes complex workflows

*3. Repository Layer (Data Access)*
- Type-safe database queries (SQLC-generated)
- CRUD operations
- Query optimization
- Data mapping

*4. Middleware Layer (Cross-Cutting Concerns)*
- Authentication (JWT validation)
- Authorization (role-based access control)
- Logging (structured logging)
- Error handling
- Request/response transformation

=== Demo Screenshots

The following 16:9 screenshots demonstrate the updated Everato platform across attendee, organizer, AI, and live engagement workflows:

#shot16_9("assets/screenshots/home.png", [Public Discovery Home Page])

#shot16_9("assets/screenshots/event_detail.png", [Event Detail Page with Ticket Selection & Live Hub Access])

#shot16_9("assets/screenshots/user_passes.png", [Attendee Wallet Displaying HMAC-SHA256 Signed QR Passes])

#shot16_9("assets/screenshots/create_event.png", [4-Step Guided Event Builder Interface])

#shot16_9("assets/screenshots/admin_dashboard.png", [Host Command Center — Analytics & Event Lineup])

#shot16_9("assets/screenshots/admin_checkin.png", [Gate Check-In Terminal — Live jsQR Camera Scanner & Manual Verification])

#shot16_9("assets/screenshots/admin_ai_copilot.png", [AI Event Copilot — LangChain + Gemini Flash with SSE Streaming])

#shot16_9("assets/screenshots/live_pulse_qa.png", [Attendee Live Pulse Hub — Real-Time Q&A, Surge Pricing & Booths])

#shot16_9("assets/screenshots/admin_live_pulse.png", [Admin Live Pulse & Booths — Sponsor Booths & Q&A Moderation])

#shot16_9("assets/screenshots/verify_cert.png", [Cryptographic Certificate Verifier (/verify)])

== New Subsystems Implemented

=== HMAC-SHA256 QR Tickets & Gate Check-In

Each confirmed ticket generates a cryptographically signed QR payload containing `ticket_id`, `event_id`, and an `HMAC-SHA256` signature computed by the Go backend. At the venue gate, organizers can verify attendees using either the live browser camera scanner (`jsQR`) or a manual Ticket ID + attendee name fallback. The backend verifies the HMAC signature and records `checked_in_at` in PostgreSQL to prevent duplicate entry.

#figure(
  image("assets/diagrams/hmac_qr_flow.png", width: 100%),
  caption: [HMAC-SHA256 QR Issuance and Gate Verification Sequence],
)

=== AI Event Copilot (LangChain + Gemini Flash SSE)

The `ai-service` Python FastAPI microservice exposes a streaming SSE endpoint that connects a LangChain tool-calling agent to Google Gemini Flash. When an organizer submits a natural-language prompt, the agent streams reasoning tokens and live tool-call events (`create_event_in_everato`, `list_events_in_everato`, `get_event_analytics`) back to the Host Console while invoking the Go REST API with the organizer's JWT.

#figure(
  image("assets/diagrams/ai_copilot_sse_flow.png", width: 100%),
  caption: [AI Event Copilot Streaming and Tool-Calling Pipeline],
)

=== Live Pulse Hub (Real-Time SSE)

Built on Go's `GlobalHub` Server-Sent Events broadcaster (`GET /api/v1/pulse/events/{eventID}/stream`), Live Pulse delivers zero-polling updates for:
- *Live Session Q&A & Moderation:* Attendees submit and upvote questions; hosts mark questions as `Answered` from the Admin Console, broadcasting `question_answered` events immediately.
- *Dynamic Surge Pricing:* Computes real-time demand multipliers (`1x`–`1.5x`) from recent booking velocity.
- *Gamified Booth Passports:* Sponsor/activity booths issue unique QR tokens so attendees earn points and climb a live leaderboard.
- *Smart Matchmaking:* Computes compatibility scores across attendee skills and interests.

=== Event Handler Implementation

```go
package handlers

import (
    "net/http"
    "github.com/gorilla/mux"
    "github.com/dtg-lucifer/everato/internal/db/repository"
    "github.com/dtg-lucifer/everato/internal/middlewares"
    "github.com/dtg-lucifer/everato/internal/services/event"
    "github.com/dtg-lucifer/everato/internal/utils"
    "github.com/dtg-lucifer/everato/pkg/config"
    "github.com/jackc/pgx/v5"
)

// EventHandler encapsulates event-related HTTP handling
type EventHandler struct {
    Repo     *repository.Queries // Type-safe repository
    Conn     *pgx.Conn           // Database connection
    BasePath string              // API base path
    Cfg      *config.Config      // Application configuration
}

// NewEventHandler creates a properly initialized handler
func NewEventHandler(conn *pgx.Conn, cfg *config.Config) *EventHandler {
    // Initialize type-safe repository (generated by SQLC)
    repo := repository.New(conn)
    return &EventHandler{
        Repo:     repo,
        Conn:     conn,
        BasePath: "/events",
        Cfg:      cfg,
    }
}

// RegisterRoutes sets up all event-related routes
func (h *EventHandler) RegisterRoutes(router *mux.Router) {
    events := router.PathPrefix(h.BasePath).Subrouter()

    // Public endpoints (no authentication required)
    events.HandleFunc("/all", h.GetAllEvents).Methods(http.MethodGet)
    events.HandleFunc("/recent", h.GetRecentEvents).Methods(http.MethodGet)
    events.HandleFunc("/{slug}", h.GetBySlug).Methods(http.MethodGet)

    // Protected endpoints (admin authentication required)
    guard := middlewares.NewAdminMiddleware(h.Repo, h.Conn, false)
    protected := events.NewRoute().Subrouter()
    protected.Use(guard.Guard)

    protected.HandleFunc("/create", h.CreateEvent).Methods(http.MethodPost)
    protected.HandleFunc("/{slug}", h.UpdateEventBySlug).Methods(http.MethodPut)
    protected.HandleFunc("/{slug}", h.DeleteEventBySlug).Methods(http.MethodDelete)
    protected.HandleFunc("/{slug}/start", h.StartEvent).Methods(http.MethodPost)
    protected.HandleFunc("/{slug}/end", h.EndEvent).Methods(http.MethodPost)
}

// CreateEvent handles event creation with validation and authorization
func (h *EventHandler) CreateEvent(w http.ResponseWriter, r *http.Request) {
    wr := utils.NewHttpWriter(w, r)

    // Validate database connectivity
    if h.Repo == nil {
        wr.Status(http.StatusBadGateway).Json(
            utils.M{"message": "Database connection unavailable"},
        )
        return
    }

    // Delegate to service layer for business logic
    event.CreateEvent(wr, h.Repo, h.Conn)
}
```

*Design Principles Demonstrated:*
- Clean separation of concerns (handler, service, repository layers)
- Type-safe database operations (SQLC-generated code)
- Middleware-based authentication and authorization
- Comprehensive error handling
- Extensive code documentation
- RESTful API design

=== Authentication Middleware

Secure JWT-based authentication implementation:

```go
package middlewares

import (
    "context"
    "net/http"
    "strings"

    "github.com/dtg-lucifer/everato/internal/db/repository"
    "github.com/dtg-lucifer/everato/internal/utils"
    "github.com/dtg-lucifer/everato/pkg"
    "github.com/jackc/pgx/v5"
)

const AuthBearerPrefix = "Bearer "

// AuthMiddleware provides JWT-based authentication
type AuthMiddleware struct {
    Repo     *repository.Queries
    Conn     *pgx.Conn
    Redirect bool // true for SSR, false for API
}

func NewAuthMiddleware(repo *repository.Queries, conn *pgx.Conn,
                       redirect bool) *AuthMiddleware {
    return &AuthMiddleware{
        Repo:     repo,
        Conn:     conn,
        Redirect: redirect,
    }
}

// Guard validates JWT tokens and adds user context
func (am *AuthMiddleware) Guard(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        token := am.extractToken(r)
        key := utils.GetEnv("JWT_SECRET", "SUPER_SECRET_KEY")
        signer := pkg.NewTokenSigner(key)

        if token == "" {
            if isUnauthenticatedAllowedPath(r.URL.Path) {
                next.ServeHTTP(w, r)
                return
            }
            am.unauthorized(w, r, "Token not found")
            return
        }

        // Verify and extract claims from JWT
        claims, err := signer.Verify(token)
        if err != nil {
            if isUnauthenticatedAllowedPath(r.URL.Path) {
                next.ServeHTTP(w, r)
                return
            }
            am.unauthorized(w, r, "Invalid token")
            return
        }

        // Add user ID to request context for downstream handlers
        userID := claims["user_id"].(string)
        ctx := context.WithValue(r.Context(), "user_id", userID)
        next.ServeHTTP(w, r.WithContext(ctx))
    })
}
```

*Security Features:*
- JWT token validation
- Context-based user identification
- Public path whitelisting
- Secure token extraction from headers/cookies
- Stateless authentication (no server-side sessions)

=== Database Queries with SQLC

Example of type-safe SQL queries generated by SQLC:

```sql
-- name: CreateEvent :one
INSERT INTO events (
    id, title, description, slug, start_time, end_time,
    location, capacity, created_by, status
) VALUES (
    $1, $2, $3, $4, $5, $6, $7, $8, $9, $10
) RETURNING *;

-- name: GetEventBySlug :one
SELECT * FROM events WHERE slug = $1 LIMIT 1;

-- name: GetAllEvents :many
SELECT * FROM events
WHERE status = 'published'
ORDER BY created_at DESC
LIMIT $1 OFFSET $2;

-- name: UpdateEvent :one
UPDATE events
SET title = $2, description = $3, start_time = $4,
    end_time = $5, location = $6, capacity = $7
WHERE id = $1
RETURNING *;
```

SQLC generates this type-safe Go code:

```go
// Generated by sqlc. DO NOT EDIT.
type Event struct {
    ID          uuid.UUID
    Title       string
    Description string
    Slug        string
    StartTime   time.Time
    EndTime     time.Time
    Location    string
    Capacity    int32
    CreatedBy   uuid.UUID
    Status      string
    CreatedAt   time.Time
    UpdatedAt   time.Time
}

func (q *Queries) CreateEvent(ctx context.Context,
                              arg CreateEventParams) (Event, error) {
    // Type-safe, compile-time verified SQL execution
}
```

*Benefits:*
- Compile-time SQL validation (errors caught before runtime)
- Full type safety (no interface{} or reflection)
- No ORM overhead - direct SQL performance
- IDE autocomplete for database operations
- Impossible to have SQL injection vulnerabilities

== Architecture Highlights

*Clean Separation of Concerns:*

#block(breakable: false)[
  ```
  everato/
  ├── main.go                    # Entry point & super-admin bootstrap
  ├── server.go                  # HTTP server & middleware setup
  ├── embedded_fs.go             # Binary embedding (React dist + assets)
  ├── ai-service/                # Python FastAPI + LangChain + Gemini SSE
  ├── config/                    # Configuration management
  ├── internal/
  │   ├── handlers/v1/api/       # HTTP REST & SSE handlers
  │   ├── services/              # event, booking, checkin, pulse, mailer
  │   ├── middlewares/           # Auth, RBAC, logging, CORS
  │   └── db/
  │       ├── migrations/        # SQL schema migrations
  │       ├── queries/           # SQL queries for SQLC
  │       └── repository/        # Generated type-safe Go code
  ├── pkg/                       # Logger, JWT, HMAC, templates
  └── www/                       # React 19 + TypeScript + TailwindCSS
      ├── src/pages/             # Public, Attendee Wallet, Live Hub & Admin
      └── dist/                  # Production build (embedded in Go)
  ```
]

*Request Flow:*

1. Client sends HTTP request
2. Router matches request to handler
3. Middleware chain executes (auth, logging, etc.)
4. Handler receives request
5. Handler calls service layer
6. Service executes business logic
7. Service calls repository for data
8. Repository executes type-safe SQL
9. Response flows back through layers
10. JSON response sent to client
