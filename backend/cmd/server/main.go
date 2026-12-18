package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"cosmic-diary/internal/config"
	"cosmic-diary/internal/db"
	"cosmic-diary/internal/handler"
	"cosmic-diary/internal/repository"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

func main() {
	cfg := config.Load()

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	poolCfg, err := pgxpool.ParseConfig(cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("invalid DATABASE_URL: %v", err)
	}
	// Disable prepared statement caching so PgBouncer transaction poolers (Supabase :6543 / Neon) work cleanly.
	poolCfg.ConnConfig.DefaultQueryExecMode = pgx.QueryExecModeExec
	poolCfg.MaxConns = 10
	poolCfg.MinConns = 1
	poolCfg.MaxConnLifetime = 30 * time.Minute
	poolCfg.MaxConnIdleTime = 5 * time.Minute

	pool, err := pgxpool.NewWithConfig(ctx, poolCfg)
	if err != nil {
		log.Fatalf("failed to create postgres pool: %v", err)
	}
	defer pool.Close()

	pingCtx, cancelPing := context.WithTimeout(ctx, 5*time.Second)
	defer cancelPing()
	if err := pool.Ping(pingCtx); err != nil {
		log.Fatalf("cannot connect to PostgreSQL (%v). Check DATABASE_URL in backend/.env", err)
	}

	if err := db.RunMigrations(ctx, pool); err != nil {
		log.Fatalf("failed to run migrations: %v", err)
	}
	log.Println("PostgreSQL connected and migrations applied")

	repo := repository.NewPostgresDiaryRepo(pool)
	h := handler.NewDiaryHandler(repo, pool)
	auth := handler.NewAuthHandler(cfg.DiaryPassword, cfg.AuthSecret)

	mux := http.NewServeMux()
	auth.RegisterRoutes(mux)
	h.RegisterRoutes(mux)

	wrapped := handler.RecoverAndLog(handler.CORS(cfg.AllowedOrigin, auth.RequireAuth(mux)))

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           wrapped,
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		log.Printf("Cosmic Diary API listening on http://localhost:%s", cfg.Port)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("server error: %v", err)
		}
	}()

	<-ctx.Done()
	log.Println("Shutting down API server...")
	shutdownCtx, cancelShutdown := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancelShutdown()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Printf("graceful shutdown error: %v", err)
	}
}
