package handler

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestAuthVerifyAndMiddleware(t *testing.T) {
	store := newMemDiaryStore()
	diaryHandler := NewDiaryHandler(store, nil)
	authHandler := NewAuthHandler("vitingtu", "test-secret-key-for-unit-tests")

	mux := http.NewServeMux()
	authHandler.RegisterRoutes(mux)
	diaryHandler.RegisterRoutes(mux)
	protected := authHandler.RequireAuth(mux)

	// 1. Unauthenticated diary access fails with 401
	reqUnauth := httptest.NewRequest(http.MethodGet, "/api/diaries", nil)
	resUnauth := httptest.NewRecorder()
	protected.ServeHTTP(resUnauth, reqUnauth)
	if resUnauth.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without token, got %d", resUnauth.Code)
	}

	// 2. Wrong password returns 401
	reqWrong := httptest.NewRequest(http.MethodPost, "/api/auth/verify", bytes.NewBufferString(`{"password":"wrong"}`))
	resWrong := httptest.NewRecorder()
	protected.ServeHTTP(resWrong, reqWrong)
	if resWrong.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for wrong password, got %d", resWrong.Code)
	}

	// 3. Correct password returns 200 with token
	reqOk := httptest.NewRequest(http.MethodPost, "/api/auth/verify", bytes.NewBufferString(`{"password":"vitingtu"}`))
	resOk := httptest.NewRecorder()
	protected.ServeHTTP(resOk, reqOk)
	if resOk.Code != http.StatusOK {
		t.Fatalf("expected 200 for valid password, got %d: %s", resOk.Code, resOk.Body.String())
	}

	var authRes struct {
		OK    bool   `json:"ok"`
		Token string `json:"token"`
	}
	if err := json.Unmarshal(resOk.Body.Bytes(), &authRes); err != nil {
		t.Fatalf("decode auth response: %v", err)
	}
	if !authRes.OK || authRes.Token == "" {
		t.Fatalf("expected ok=true and non-empty token, got %+v", authRes)
	}

	// 4. Authenticated diary access succeeds
	reqAuthed := httptest.NewRequest(http.MethodGet, "/api/diaries", nil)
	reqAuthed.Header.Set("Authorization", "Bearer "+authRes.Token)
	resAuthed := httptest.NewRecorder()
	protected.ServeHTTP(resAuthed, reqAuthed)
	if resAuthed.Code != http.StatusOK {
		t.Fatalf("expected 200 with valid bearer token, got %d: %s", resAuthed.Code, resAuthed.Body.String())
	}
}
