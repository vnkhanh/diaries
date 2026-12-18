package handler

import (
	"log"
	"net/http"
	"strings"
	"time"
)

// CORS wraps an http.Handler with Cross-Origin Resource Sharing headers.
// Supports comma-separated origins, "*", and subdomain wildcards like "https://*.vercel.app".
func CORS(allowedOrigin string, next http.Handler) http.Handler {
	origins := make(map[string]bool)
	var wildcardSuffixes []string

	for _, o := range strings.Split(allowedOrigin, ",") {
		trimmed := strings.TrimRight(strings.TrimSpace(o), "/")
		if trimmed == "" {
			continue
		}
		if strings.HasPrefix(trimmed, "https://*.") {
			wildcardSuffixes = append(wildcardSuffixes, strings.TrimPrefix(trimmed, "https://*"))
			continue
		}
		if strings.HasPrefix(trimmed, "http://*.") {
			wildcardSuffixes = append(wildcardSuffixes, strings.TrimPrefix(trimmed, "http://*"))
			continue
		}
		origins[trimmed] = true
	}

	isAllowed := func(origin string) bool {
		normalized := strings.TrimRight(strings.TrimSpace(origin), "/")
		if normalized == "" {
			return false
		}
		if origins["*"] || origins[normalized] {
			return true
		}
		for _, suffix := range wildcardSuffixes {
			if (strings.HasPrefix(normalized, "https://") || strings.HasPrefix(normalized, "http://")) &&
				strings.HasSuffix(normalized, suffix) {
				return true
			}
		}
		return false
	}

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin != "" && isAllowed(origin) {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Vary", "Origin")
		} else if origins["*"] {
			w.Header().Set("Access-Control-Allow-Origin", "*")
		}

		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		next.ServeHTTP(w, r)
	})
}

// RecoverAndLog logs request timing and catches panics cleanly.
func RecoverAndLog(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		defer func() {
			if rec := recover(); rec != nil {
				log.Printf("panic recovered on %s %s: %v", r.Method, r.URL.Path, rec)
				writeError(w, http.StatusInternalServerError, "lỗi hệ thống không mong muốn")
			}
		}()
		next.ServeHTTP(w, r)
		log.Printf("%s %s (%s)", r.Method, r.URL.Path, time.Since(start).Round(time.Millisecond))
	})
}
