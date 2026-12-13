package api

import (
	"context"
	"net/http"

	"github.com/gorilla/mux"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/dtg-lucifer/everato/config"
	"github.com/dtg-lucifer/everato/internal/db/repository"
	"github.com/dtg-lucifer/everato/internal/handlers"
	"github.com/dtg-lucifer/everato/internal/middlewares"
	"github.com/dtg-lucifer/everato/internal/services/pulse"
	"github.com/dtg-lucifer/everato/internal/utils"
	"github.com/dtg-lucifer/everato/pkg"
)

// PulseHandler manages Live Pulse SSE streams, seat locking, dynamic pricing,
// live Q&A, and gamified booth passport endpoints.
type PulseHandler struct {
	Repo     *repository.Queries
	Conn     *pgx.Conn
	BasePath string
	Cfg      *config.Config
}

var _ handlers.Handler = (*PulseHandler)(nil)

// NewPulseHandler creates and initializes a PulseHandler.
func NewPulseHandler(cfg *config.Config) *PulseHandler {
	logger := pkg.NewLogger()
	defer logger.Close()

	dbURL := utils.GetEnv("DB_URL", "postgres://piush:root_access@localhost:5432/everato?ssl_mode=disable")
	pool, err := pgxpool.New(context.Background(), dbURL)
	if err != nil {
		logger.StdoutLogger.Error("Error connecting to postgres pool", "err", err.Error())
		return &PulseHandler{BasePath: "/pulse", Cfg: cfg}
	}
	conn, _ := pgx.Connect(context.Background(), dbURL)

	return &PulseHandler{
		Repo:     repository.New(pool),
		Conn:     conn,
		BasePath: "/pulse",
		Cfg:      cfg,
	}
}

// RegisterRoutes registers all Live Pulse routes under /api/v1/pulse.
func (h *PulseHandler) RegisterRoutes(router *mux.Router) {
	p := router.PathPrefix(h.BasePath).Subrouter()

	// Public real-time endpoints
	p.HandleFunc("/events/{eventID}/stream", h.StreamEventPulse).Methods(http.MethodGet)
	p.HandleFunc("/events/{eventID}/seats", h.GetSeatMap).Methods(http.MethodGet)
	p.HandleFunc("/events/{eventID}/pricing", h.GetDynamicPricing).Methods(http.MethodGet)
	p.HandleFunc("/events/{eventID}/qa", h.GetQuestions).Methods(http.MethodGet)
	p.HandleFunc("/events/{eventID}/booths", h.GetBooths).Methods(http.MethodGet)

	// Authenticated attendee endpoints
	userGuard := middlewares.NewAuthMiddleware(h.Repo, h.Conn, false)
	authed := p.NewRoute().Subrouter()
	authed.Use(userGuard.Guard)
	authed.HandleFunc("/events/{eventID}/seats/lock", h.LockSeat).Methods(http.MethodPost)
	authed.HandleFunc("/events/{eventID}/seats/unlock", h.UnlockSeat).Methods(http.MethodPost)
	authed.HandleFunc("/events/{eventID}/qa", h.AskQuestion).Methods(http.MethodPost)
	authed.HandleFunc("/events/{eventID}/qa/{questionID}/upvote", h.UpvoteQuestion).Methods(http.MethodPost)
	authed.HandleFunc("/events/{eventID}/booths/scan", h.ScanBooth).Methods(http.MethodPost)

	// Admin endpoints
	adminGuard := middlewares.NewAdminMiddleware(h.Repo, h.Conn, false)
	admin := p.NewRoute().Subrouter()
	admin.Use(adminGuard.Guard)
	admin.HandleFunc("/events/{eventID}/booths", h.CreateBooth).Methods(http.MethodPost)
	admin.HandleFunc("/events/{eventID}/qa/{questionID}/answer", h.AnswerQuestion).Methods(http.MethodPost)
}

func (h *PulseHandler) StreamEventPulse(w http.ResponseWriter, r *http.Request) {
	eventID := mux.Vars(r)["eventID"]
	pulse.GlobalHub.ServeSSE(w, r, eventID)
}

func (h *PulseHandler) GetSeatMap(w http.ResponseWriter, r *http.Request) {
	wr := utils.NewHttpWriter(w, r)
	if h.Repo == nil {
		wr.Status(http.StatusBadGateway).Json(utils.M{"error": "No database connection"})
		return
	}
	pulse.GetSeatMap(wr, h.Repo)
}

func (h *PulseHandler) LockSeat(w http.ResponseWriter, r *http.Request) {
	wr := utils.NewHttpWriter(w, r)
	if h.Repo == nil {
		wr.Status(http.StatusBadGateway).Json(utils.M{"error": "No database connection"})
		return
	}
	pulse.LockSeat(wr, h.Repo)
}

func (h *PulseHandler) UnlockSeat(w http.ResponseWriter, r *http.Request) {
	wr := utils.NewHttpWriter(w, r)
	if h.Repo == nil {
		wr.Status(http.StatusBadGateway).Json(utils.M{"error": "No database connection"})
		return
	}
	pulse.UnlockSeat(wr, h.Repo)
}

func (h *PulseHandler) GetDynamicPricing(w http.ResponseWriter, r *http.Request) {
	wr := utils.NewHttpWriter(w, r)
	if h.Repo == nil {
		wr.Status(http.StatusBadGateway).Json(utils.M{"error": "No database connection"})
		return
	}
	pulse.GetDynamicPricing(wr, h.Repo)
}

func (h *PulseHandler) GetQuestions(w http.ResponseWriter, r *http.Request) {
	wr := utils.NewHttpWriter(w, r)
	if h.Repo == nil {
		wr.Status(http.StatusBadGateway).Json(utils.M{"error": "No database connection"})
		return
	}
	pulse.GetQuestions(wr, h.Repo)
}

func (h *PulseHandler) AskQuestion(w http.ResponseWriter, r *http.Request) {
	wr := utils.NewHttpWriter(w, r)
	if h.Repo == nil {
		wr.Status(http.StatusBadGateway).Json(utils.M{"error": "No database connection"})
		return
	}
	pulse.AskQuestion(wr, h.Repo)
}

func (h *PulseHandler) UpvoteQuestion(w http.ResponseWriter, r *http.Request) {
	wr := utils.NewHttpWriter(w, r)
	if h.Repo == nil {
		wr.Status(http.StatusBadGateway).Json(utils.M{"error": "No database connection"})
		return
	}
	pulse.UpvoteQuestion(wr, h.Repo)
}

func (h *PulseHandler) AnswerQuestion(w http.ResponseWriter, r *http.Request) {
	wr := utils.NewHttpWriter(w, r)
	if h.Repo == nil {
		wr.Status(http.StatusBadGateway).Json(utils.M{"error": "No database connection"})
		return
	}
	pulse.AnswerQuestion(wr, h.Repo)
}

func (h *PulseHandler) GetBooths(w http.ResponseWriter, r *http.Request) {
	wr := utils.NewHttpWriter(w, r)
	if h.Repo == nil {
		wr.Status(http.StatusBadGateway).Json(utils.M{"error": "No database connection"})
		return
	}
	pulse.GetBoothsAndLeaderboard(wr, h.Repo)
}

func (h *PulseHandler) CreateBooth(w http.ResponseWriter, r *http.Request) {
	wr := utils.NewHttpWriter(w, r)
	if h.Repo == nil {
		wr.Status(http.StatusBadGateway).Json(utils.M{"error": "No database connection"})
		return
	}
	pulse.CreateBooth(wr, h.Repo)
}

func (h *PulseHandler) ScanBooth(w http.ResponseWriter, r *http.Request) {
	wr := utils.NewHttpWriter(w, r)
	if h.Repo == nil {
		wr.Status(http.StatusBadGateway).Json(utils.M{"error": "No database connection"})
		return
	}
	pulse.ScanBooth(wr, h.Repo)
}
