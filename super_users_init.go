package main

import (
	"context"
	"errors"

	"github.com/dtg-lucifer/everato/config"
	"github.com/dtg-lucifer/everato/internal/db/repository"
	"github.com/dtg-lucifer/everato/internal/utils"
	"github.com/dtg-lucifer/everato/pkg"
	"github.com/jackc/pgx/v5"
)

func SuperUserInit(cfg *config.Config) error {
	// Initialize the super user with the provided configuration
	// This function should create a super user if it doesn't exist
	// and set up necessary permissions or roles
	logger := pkg.NewLogger()

	// Establish connection to the PostgreSQL database using connection string from environment
	conn, err := pgx.Connect(
		context.Background(),
		utils.GetEnv("DB_URL", "postgres://piush:root_access@localhost:5432/everato?ssl_mode=disable"),
	)

	if err != nil {
		logger.StdoutLogger.Error("Error connecting to the postgres db", "err", err.Error())
		return err
	}

	// Initialize the repository with the database connection
	repo := repository.New(conn)

	tx, err := conn.Begin(context.Background())
	if err != nil {
		logger.StdoutLogger.Error("Error starting transaction", "err", err.Error())
		return err
	}

	for _, su := range cfg.SuperUsers {
		// hash the password before saving into db
		hashedPassword, err := utils.BcryptHash(su.Password)
		if err != nil {
			logger.StdoutLogger.Error("Error hashing password", "err", err.Error(), "email", su.Email)
			return tx.Rollback(context.Background())
		}

		u, err := repo.WithTx(tx).CreateSuperUserIfNotExists(
			context.Background(),
			repository.CreateSuperUserIfNotExistsParams{
				Column1: su.UserName,
				Column2: su.Name,
				Column3: su.Email,
				Column4: hashedPassword,
			},
		)
		if err != nil {
			if errors.Is(err, pgx.ErrNoRows) {
				logger.StdoutLogger.Info("Super user already exists, syncing password", "email", su.Email)
				if err := repo.WithTx(tx).UpdateSuperUserPassword(
					context.Background(),
					repository.UpdateSuperUserPasswordParams{
						Email:    su.Email,
						Password: hashedPassword,
					},
				); err != nil {
					logger.StdoutLogger.Error("Error updating super user password", "err", err.Error(), "email", su.Email)
					tx.Rollback(context.Background())
					return err
				}
				continue
			}
			logger.StdoutLogger.Error("Error creating super user", "err", err.Error(), "email", su.Email)
			tx.Rollback(context.Background())
			return err
		}

		logger.StdoutLogger.Info(
			"Adding user with following details",
			"username", u.Username,
			"email", u.Email,
			"role", u.Role, // This will be a string
			"permissions", u.Permissions, // Show as a raw object
		)
	}

	if err := tx.Commit(context.Background()); err != nil {
		logger.StdoutLogger.Error("Error committing transaction", "err", err.Error())
		return err
	}

	return nil
}
