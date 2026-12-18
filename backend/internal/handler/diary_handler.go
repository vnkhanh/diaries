package handler

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"cosmic-diary/internal/model"
	"cosmic-diary/internal/repository"
)

// HealthChecker verifies database connectivity for /api/health.
type HealthChecker interface {
	Ping(ctx context.Context) error
}

// DiaryHandler exposes HTTP endpoints for the Cosmic Diary API.
type DiaryHandler struct {
	store  repository.DiaryStore
	health HealthChecker
}

// NewDiaryHandler constructs a DiaryHandler with its backing store and optional health checker.
func NewDiaryHandler(store repository.DiaryStore, health HealthChecker) *DiaryHandler {
	return &DiaryHandler{
		store:  store,
		health: health,
	}
}

// RegisterRoutes attaches all API routes onto a Go 1.22+ ServeMux.
func (h *DiaryHandler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/health", h.Health)
	mux.HandleFunc("GET /api/diaries", h.List)
	mux.HandleFunc("POST /api/diaries", h.Create)
	mux.HandleFunc("GET /api/diaries/stats", h.Stats)
	mux.HandleFunc("POST /api/diaries/seed", h.Seed)
	mux.HandleFunc("GET /api/diaries/{id}", h.GetByID)
	mux.HandleFunc("PUT /api/diaries/{id}", h.Update)
	mux.HandleFunc("PATCH /api/diaries/{id}/favorite", h.ToggleFavorite)
	mux.HandleFunc("DELETE /api/diaries/{id}", h.Delete)
}

func (h *DiaryHandler) Health(w http.ResponseWriter, r *http.Request) {
	status := "ok"
	dbStatus := "connected"
	httpCode := http.StatusOK

	if h.health != nil {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if err := h.health.Ping(ctx); err != nil {
			status = "degraded"
			dbStatus = "disconnected"
			httpCode = http.StatusServiceUnavailable
		}
	}

	writeJSON(w, httpCode, map[string]any{
		"status":   status,
		"database": dbStatus,
		"time":     time.Now().UTC(),
	})
}

func (h *DiaryHandler) List(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	filter := model.DiaryFilter{
		Mood:      strings.TrimSpace(q.Get("mood")),
		Search:    strings.TrimSpace(q.Get("search")),
		Favorites: q.Get("favorites") == "true",
	}

	diaries, err := h.store.List(r.Context(), filter)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "không thể tải danh sách tinh hà nhật ký")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"diaries": diaries,
		"count":   len(diaries),
	})
}

func (h *DiaryHandler) GetByID(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if !isValidUUID(id) {
		writeError(w, http.StatusBadRequest, "mã định danh tinh hà không hợp lệ")
		return
	}

	diary, err := h.store.GetByID(r.Context(), id)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			writeError(w, http.StatusNotFound, "không tìm thấy tinh hà nhật ký này")
			return
		}
		writeError(w, http.StatusInternalServerError, "không thể đọc nhật ký")
		return
	}

	writeJSON(w, http.StatusOK, diary)
}

func (h *DiaryHandler) Create(w http.ResponseWriter, r *http.Request) {
	var req model.CreateDiaryRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "dữ liệu JSON không hợp lệ")
		return
	}

	count, err := h.store.Count(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "không thể khởi tạo quỹ đạo tinh hà")
		return
	}

	diary, err := model.BuildDiaryFromCreate(req, count)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	created, err := h.store.Create(r.Context(), diary)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "không thể lưu nhật ký vào ngân hà")
		return
	}

	writeJSON(w, http.StatusCreated, created)
}

func (h *DiaryHandler) Update(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if !isValidUUID(id) {
		writeError(w, http.StatusBadRequest, "mã định danh tinh hà không hợp lệ")
		return
	}

	var req model.UpdateDiaryRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "dữ liệu JSON không hợp lệ")
		return
	}

	existing, err := h.store.GetByID(r.Context(), id)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			writeError(w, http.StatusNotFound, "không tìm thấy tinh hà nhật ký này")
			return
		}
		writeError(w, http.StatusInternalServerError, "không thể tải dữ liệu nhật ký")
		return
	}

	updatedModel, err := model.ApplyUpdate(existing, req)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	saved, err := h.store.Update(r.Context(), updatedModel)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			writeError(w, http.StatusNotFound, "không tìm thấy tinh hà nhật ký này")
			return
		}
		writeError(w, http.StatusInternalServerError, "không thể cập nhật tinh hà nhật ký")
		return
	}

	writeJSON(w, http.StatusOK, saved)
}

func (h *DiaryHandler) ToggleFavorite(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if !isValidUUID(id) {
		writeError(w, http.StatusBadRequest, "mã định danh tinh hà không hợp lệ")
		return
	}

	updated, err := h.store.ToggleFavorite(r.Context(), id)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			writeError(w, http.StatusNotFound, "không tìm thấy tinh hà nhật ký này")
			return
		}
		writeError(w, http.StatusInternalServerError, "không thể cập nhật trạng thái ngôi sao yêu thích")
		return
	}

	writeJSON(w, http.StatusOK, updated)
}

func (h *DiaryHandler) Delete(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if !isValidUUID(id) {
		writeError(w, http.StatusBadRequest, "mã định danh tinh hà không hợp lệ")
		return
	}

	if err := h.store.Delete(r.Context(), id); err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			writeError(w, http.StatusNotFound, "không tìm thấy tinh hà nhật ký này")
			return
		}
		writeError(w, http.StatusInternalServerError, "không thể xóa tinh hà nhật ký")
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{
		"deleted_id": id,
	})
}

func (h *DiaryHandler) Stats(w http.ResponseWriter, r *http.Request) {
	stats, err := h.store.Stats(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "không thể thống kê ngân hà")
		return
	}
	writeJSON(w, http.StatusOK, stats)
}

// Seed populates sample diary nebulae only if the galaxy is currently empty.
func (h *DiaryHandler) Seed(w http.ResponseWriter, r *http.Request) {
	count, err := h.store.Count(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "không thể kiểm tra ngân hà")
		return
	}
	if count > 0 {
		writeJSON(w, http.StatusOK, map[string]any{
			"seeded":  0,
			"message": "ngân hà đã có tinh hà nhật ký",
		})
		return
	}

	now := time.Now().UTC()
	samples := []model.CreateDiaryRequest{
		{
			Title:      "Buổi sáng đầy nắng bên cửa sổ",
			Content:    "Sáng nay thức dậy sớm, pha một ly cà phê ấm và nhìn nắng len qua rèm cửa. Tự nhiên thấy mọi lo toan hôm qua nhẹ bẫng đi như bụi sao tan trong ánh bình minh.",
			Mood:       "happy",
			Tags:       []string{"bình minh", "cà phê", "bình yên"},
			NebulaType: "supernova",
			IsFavorite: true,
			EntryDate:  ptrTime(now.Add(-12 * 24 * time.Hour)),
		},
		{
			Title:      "Chiều mưa nghe lại bản nhạc cũ",
			Content:    "Cơn mưa rào bất chợt làm cả thành phố chậm lại một nhịp. Nghe lại những giai điệu từ vài năm trước, bỗng nhớ cảm giác ngây ngô của những ngày đầu bắt đầu ước mơ.",
			Mood:       "nostalgic",
			Tags:       []string{"mưa", "ký ức", "âm nhạc"},
			NebulaType: "cluster",
			IsFavorite: false,
			EntryDate:  ptrTime(now.Add(-9 * 24 * time.Hour)),
		},
		{
			Title:      "Ý tưởng mới lúc nửa đêm",
			Content:    "Khi mọi người đã ngủ say, đầu óc mình lại sáng rực lên những mảnh ghép cho dự án mới. Viết vội vào sổ tay trước khi những tia sáng này trôi mất.",
			Mood:       "inspired",
			Tags:       []string{"sáng tạo", "đêm khuya", "ý tưởng"},
			NebulaType: "spiral",
			IsFavorite: true,
			EntryDate:  ptrTime(now.Add(-6 * 24 * time.Hour)),
		},
		{
			Title:      "Một ngày lặng lẽ đi bộ quanh hồ",
			Content:    "Không mang theo tai nghe, chỉ đi bộ và lắng nghe tiếng gió qua hàng cây. Hóa ra sự tĩnh lặng cũng có trọng lực riêng, giữ tâm trí mình xoay quanh điều thật sự quan trọng.",
			Mood:       "peaceful",
			Tags:       []string{"tĩnh lặng", "dạo bộ"},
			NebulaType: "spiral",
			IsFavorite: false,
			EntryDate:  ptrTime(now.Add(-4 * 24 * time.Hour)),
		},
		{
			Title:      "Khoảnh khắc tim đập nhanh vì thử thách mới",
			Content:    "Hôm nay dám bước ra khỏi vùng an toàn để nhận một nhiệm vụ khó hơn nhiều. Hơi hồi hộp nhưng cảm giác sống động từng giây thật sự rất đáng giá.",
			Mood:       "passionate",
			Tags:       []string{"dũng cảm", "trưởng thành"},
			NebulaType: "butterfly",
			IsFavorite: false,
			EntryDate:  ptrTime(now.Add(-2 * 24 * time.Hour)),
		},
		{
			Title:      "Đêm trăng tròn và vài câu hỏi chưa có đáp án",
			Content:    "Có những ngày lòng hơi chùng xuống mà chẳng rõ nguyên nhân. Ghi lại ở đây để mai này nhìn lại, biết rằng ngay cả những khoảng tối cũng là một phần của dãy ngân hà.",
			Mood:       "melancholy",
			Tags:       []string{"suy tư", "trăng tròn"},
			NebulaType: "ring",
			IsFavorite: false,
			EntryDate:  ptrTime(now.Add(-18 * time.Hour)),
		},
	}

	created := make([]model.Diary, 0, len(samples))
	for i, s := range samples {
		d, err := model.BuildDiaryFromCreate(s, i)
		if err != nil {
			continue
		}
		saved, err := h.store.Create(r.Context(), d)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "không thể tạo dữ liệu tinh hà mẫu")
			return
		}
		created = append(created, saved)
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"seeded":  len(created),
		"diaries": created,
	})
}

func ptrTime(t time.Time) *time.Time {
	return &t
}

func decodeJSON(r *http.Request, dst any) error {
	dec := json.NewDecoder(http.MaxBytesReader(nil, r.Body, 1<<20))
	dec.DisallowUnknownFields()
	return dec.Decode(dst)
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

func isValidUUID(id string) bool {
	if len(id) != 36 {
		return false
	}
	for i := 0; i < 36; i++ {
		if i == 8 || i == 13 || i == 18 || i == 23 {
			if id[i] != '-' {
				return false
			}
			continue
		}
		ch := id[i]
		isHex := (ch >= '0' && ch <= '9') || (ch >= 'a' && ch <= 'f') || (ch >= 'A' && ch <= 'F')
		if !isHex {
			return false
		}
	}
	return true
}
