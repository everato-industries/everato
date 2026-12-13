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
	"github.com/dtg-lucifer/everato/internal/services/certificate"
	"github.com/dtg-lucifer/everato/internal/utils"
	"github.com/dtg-lucifer/everato/pkg"
)

// CertificateHandler manages verifiable Proof-of-Attendance certificates
// and Stake-to-RSVP escrow endpoints.
type CertificateHandler struct {
	Repo *repository.Queries
	Conn *pgx.Conn
	Cfg  *config.Config
}

var _ handlers.Handler = (*CertificateHandler)(nil)

// NewCertificateHandler creates and initializes a CertificateHandler.
func NewCertificateHandler(cfg *config.Config) *CertificateHandler {
	logger := pkg.NewLogger()
	defer logger.Close()

	dbURL := utils.GetEnv("DB_URL", "postgres://piush:root_access@localhost:5432/everato?ssl_mode=disable")
	pool, err := pgxpool.New(context.Background(), dbURL)
	if err != nil {
		logger.StdoutLogger.Error("Error connecting to postgres pool", "err", err.Error())
		return &CertificateHandler{Cfg: cfg}
	}
	conn, _ := pgx.Connect(context.Background(), dbURL)

	return &CertificateHandler{
		Repo: repository.New(pool),
		Conn: conn,
		Cfg:  cfg,
	}
}

// RegisterRoutes registers certificate and stake escrow routes.
func (h *CertificateHandler) RegisterRoutes(router *mux.Router) {
	certs := router.PathPrefix("/certificates").Subrouter()
	certs.HandleFunc("/verify/{certCode}", h.VerifyCertificate).Methods(http.MethodGet)

	guard := middlewares.NewAuthMiddleware(h.Repo, h.Conn, false)
	authedCerts := certs.NewRoute().Subrouter()
	authedCerts.Use(guard.Guard)
	authedCerts.HandleFunc("/my", h.GetMyCertificates).Methods(http.MethodGet)
	authedCerts.HandleFunc("/claim/{ticketID}", h.ClaimCertificate).Methods(http.MethodPost)

	stakes := router.PathPrefix("/stakes").Subrouter()
	stakes.Use(guard.Guard)
	stakes.HandleFunc("/my", h.GetMyStakes).Methods(http.MethodGet)
	stakes.HandleFunc("/lock", h.CreateStake).Methods(http.MethodPost)
}

func (h *CertificateHandler) VerifyCertificate(w http.ResponseWriter, r *http.Request) {
	wr := utils.NewHttpWriter(w, r)
	if h.Repo == nil {
		wr.Status(http.StatusBadGateway).Json(utils.M{"error": "No database connection"})
		return
	}
	secret := utils.GetEnv("JWT_SECRET", "SUPER_SECRET_KEY")
	certificate.VerifyCertificate(wr, h.Repo, secret)
}

func (h *CertificateHandler) GetMyCertificates(w http.ResponseWriter, r *http.Request) {
	wr := utils.NewHttpWriter(w, r)
	if h.Repo == nil {
		wr.Status(http.StatusBadGateway).Json(utils.M{"error": "No database connection"})
		return
	}
	certificate.GetMyCertificates(wr, h.Repo)
}

func (h *CertificateHandler) ClaimCertificate(w http.ResponseWriter, r *http.Request) {
	wr := utils.NewHttpWriter(w, r)
	if h.Repo == nil {
		wr.Status(http.StatusBadGateway).Json(utils.M{"error": "No database connection"})
		return
	}
	secret := utils.GetEnv("JWT_SECRET", "SUPER_SECRET_KEY")
	certificate.ClaimCertificate(wr, h.Repo, secret)
}

func (h *CertificateHandler) GetMyStakes(w http.ResponseWriter, r *http.Request) {
	wr := utils.NewHttpWriter(w, r)
	if h.Repo == nil {
		wr.Status(http.StatusBadGateway).Json(utils.M{"error": "No database connection"})
		return
	}
	certificate.GetMyStakes(wr, h.Repo)
}

func (h *CertificateHandler) CreateStake(w http.ResponseWriter, r *http.Request) {
	wr := utils.NewHttpWriter(w, r)
	if h.Repo == nil {
		wr.Status(http.StatusBadGateway).Json(utils.M{"error": "No database connection"})
		return
	}
	certificate.CreateStake(wr, h.Repo)
}
