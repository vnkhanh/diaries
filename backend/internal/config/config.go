package config

import (
	"os"
	"strings"

	"github.com/joho/godotenv"
)

// Config holds runtime configuration for the Cosmic Diary API server.
type Config struct {
	Port          string
	DatabaseURL   string
	AllowedOrigin string
	DiaryPassword string
	AuthSecret    string
}

// Load reads configuration from .env.local / .env (if present) and environment variables.
func Load() Config {
	for _, envFile := range []string{".env.local", "../.env.local", ".env", "../.env"} {
		_ = godotenv.Load(envFile)
	}

	port := strings.TrimSpace(os.Getenv("PORT"))
	if port == "" {
		port = "8080"
	}

	dbURL := strings.TrimSpace(os.Getenv("DATABASE_URL"))
	if dbURL == "" {
		dbURL = "postgres://postgres:postgres@localhost:5432/cosmic_diary?sslmode=disable"
	}

	allowedOrigin := strings.TrimSpace(os.Getenv("ALLOWED_ORIGIN"))
	if allowedOrigin == "" {
		allowedOrigin = "http://localhost:5173"
	}

	diaryPassword := os.Getenv("DIARY_PASSWORD")
	if diaryPassword == "" {
		diaryPassword = "vitingtu"
	}

	authSecret := strings.TrimSpace(os.Getenv("AUTH_SECRET"))

	return Config{
		Port:          port,
		DatabaseURL:   dbURL,
		AllowedOrigin: allowedOrigin,
		DiaryPassword: diaryPassword,
		AuthSecret:    authSecret,
	}
}
