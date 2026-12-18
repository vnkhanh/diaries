package handler

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestCORSMiddleware(t *testing.T) {
	inner := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	})

	h := CORS("http://localhost:5173/, https://*.vercel.app", inner)

	cases := []struct {
		name         string
		origin       string
		wantAllowVal string
	}{
		{"exact match with trailing slash normalized", "http://localhost:5173", "http://localhost:5173"},
		{"vercel preview wildcard match", "https://cosmic-diary-git-main.vercel.app", "https://cosmic-diary-git-main.vercel.app"},
		{"disallowed origin", "https://evil.example.com", ""},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodOptions, "/api/health", nil)
			req.Header.Set("Origin", tc.origin)
			rec := httptest.NewRecorder()
			h.ServeHTTP(rec, req)

			got := rec.Header().Get("Access-Control-Allow-Origin")
			if got != tc.wantAllowVal {
				t.Errorf("origin %q: got Access-Control-Allow-Origin=%q, want %q", tc.origin, got, tc.wantAllowVal)
			}
		})
	}
}
