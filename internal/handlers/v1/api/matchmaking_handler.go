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
	"github.com/dtg-lucifer/everato/internal/services/matchmaking"
	"github.com/dtg-lucifer/everato/internal/utils"
	"github.com/dtg-lucifer/everato/pkg"
)

// MatchmakingHandler manages attendee networking profiles and smart event matchmaking.
type MatchmakingHandler struct {
	Repo     *repository.Queries
	Conn     *pgx.Conn
	BasePath string
	Cfg      *config.Config
}

var _ handlers.Handler = (*MatchmakingHandler)(nil)

// NewMatchmakingHandler creates and initializes a MatchmakingHandler.
func NewMatchmakingHandler(cfg *config.Config) *MatchmakingHandler {
	logger := pkg.NewLogger()
	defer logger.Close()

	dbURL := utils.GetEnv("DB_URL", "postgres://piush:root_access@localhost:5432/everato?ssl_mode=disable")
	pool, err := pgxpool.New(context.Background(), dbURL)
	if err != nil {
		logger.StdoutLogger.Error("Error connecting to postgres pool", "err", err.Error())
		return &MatchmakingHandler{BasePath: "/matchmaking", Cfg: cfg}
	}
	conn, _ := pgx.Connect(context.Background(), dbURL)

	return &MatchmakingHandler{
		Repo:     repository.New(pool),
		Conn:     conn,
		BasePath: "/matchmaking",
		Cfg:      cfg,
	}
}

// RegisterRoutes registers matchmaking routes under /api/v1/matchmaking.
func (h *MatchmakingHandler) RegisterRoutes(router *mux.Router) {
	mm := router.PathPrefix(h.BasePath).Subrouter()

	guard := middlewares.NewAuthMiddleware(h.Repo, h.Conn, false)
	mm.Use(guard.Guard)

	mm.HandleFunc("/profile", h.UpsertProfile).Methods(http.MethodPut)
	mm.HandleFunc("/events/{eventID}/matches", h.GetEventMatches).Methods(http.MethodGet)
}

func (h *MatchmakingHandler) UpsertProfile(w http.ResponseWriter, r *http.Request) {
	wr := utils.NewHttpWriter(w, r)
	if h.Repo == nil {
		wr.Status(http.StatusBadGateway).Json(utils.M{"error": "No database connection"})
		return
	}
	matchmaking.UpsertProfile(wr, h.Repo)
}

func (h *MatchmakingHandler) GetEventMatches(w http.ResponseWriter, r *http.Request) {
	wr := utils.NewHttpWriter(w, r)
	if h.Repo == nil {
		wr.Status(http.StatusBadGateway).Json(utils.M{"error": "No database connection"})
		return
	}
	matchmaking.GetEventMatches(wr, h.Repo)
}
