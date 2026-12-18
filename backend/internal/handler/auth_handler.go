package handler

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// AuthHandler verifies the cosmic constellation password and issues/checks HMAC session tokens.
type AuthHandler struct {
	passwordHash [32]byte
	secret       []byte
}

// NewAuthHandler constructs an AuthHandler using the configured diary password and optional secret.
func NewAuthHandler(password string, secret string) *AuthHandler {
	secBytes := []byte(strings.TrimSpace(secret))
	if len(secBytes) < 16 {
		secBytes = make([]byte, 32)
		if _, err := rand.Read(secBytes); err != nil {
			// Fallback deterministic derivation if rand fails (virtually impossible)
			sum := sha256.Sum256([]byte("cosmic-diary-fallback-" + password))
			secBytes = sum[:]
		}
	}

	return &AuthHandler{
		passwordHash: sha256.Sum256([]byte(password)),
		secret:       secBytes,
	}
}

// RegisterRoutes attaches authentication endpoints onto the ServeMux.
func (a *AuthHandler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/auth/verify", a.VerifyPassword)
	mux.HandleFunc("GET /api/auth/session", a.CheckSession)
}

type verifyPasswordRequest struct {
	Password string `json:"password"`
}

func (a *AuthHandler) VerifyPassword(w http.ResponseWriter, r *http.Request) {
	var req verifyPasswordRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "dữ liệu mật khẩu không hợp lệ")
		return
	}

	candidateHash := sha256.Sum256([]byte(req.Password))
	if subtle.ConstantTimeCompare(a.passwordHash[:], candidateHash[:]) != 1 {
		writeJSON(w, http.StatusUnauthorized, map[string]any{
			"ok":    false,
			"error": "Vì tinh tú chưa khớp rồi!",
		})
		return
	}

	token, err := a.issueToken(24 * time.Hour)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "không thể tạo phiên đăng nhập")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"ok":    true,
		"token": token,
	})
}

func (a *AuthHandler) CheckSession(w http.ResponseWriter, r *http.Request) {
	token := extractBearerToken(r)
	if !a.validateToken(token) {
		writeJSON(w, http.StatusUnauthorized, map[string]any{
			"authenticated": false,
		})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"authenticated": true,
	})
}

// RequireAuth protects diary API routes while leaving health and auth routes accessible.
func (a *AuthHandler) RequireAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		path := r.URL.Path
		if r.Method == http.MethodOptions ||
			path == "/api/health" ||
			path == "/api/auth/verify" ||
			path == "/api/auth/session" {
			next.ServeHTTP(w, r)
			return
		}

		token := extractBearerToken(r)
		if !a.validateToken(token) {
			writeError(w, http.StatusUnauthorized, "vui lòng nhập đúng vì tinh tú để mở khóa nhật ký")
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (a *AuthHandler) issueToken(ttl time.Duration) (string, error) {
	nonce := make([]byte, 12)
	if _, err := rand.Read(nonce); err != nil {
		return "", err
	}
	exp := time.Now().UTC().Add(ttl).Unix()
	payload := strconv.FormatInt(exp, 10) + "." + hex.EncodeToString(nonce)
	sig := a.sign(payload)
	return base64.RawURLEncoding.EncodeToString([]byte(payload)) + "." + sig, nil
}

func (a *AuthHandler) validateToken(token string) bool {
	if token == "" {
		return false
	}
	parts := strings.Split(token, ".")
	if len(parts) != 2 {
		return false
	}
	payloadBytes, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return false
	}
	payload := string(payloadBytes)
	expectedSig := a.sign(payload)
	if !hmac.Equal([]byte(parts[1]), []byte(expectedSig)) {
		return false
	}

	fields := strings.Split(payload, ".")
	if len(fields) != 2 {
		return false
	}
	exp, err := strconv.ParseInt(fields[0], 10, 64)
	if err != nil {
		return false
	}
	return time.Now().UTC().Unix() <= exp
}

func (a *AuthHandler) sign(payload string) string {
	mac := hmac.New(sha256.New, a.secret)
	_, _ = mac.Write([]byte(payload))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func extractBearerToken(r *http.Request) string {
	authHeader := strings.TrimSpace(r.Header.Get("Authorization"))
	if len(authHeader) > 7 && strings.EqualFold(authHeader[:7], "Bearer ") {
		return strings.TrimSpace(authHeader[7:])
	}
	return ""
}
