package handler

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"cosmic-diary/internal/model"
	"cosmic-diary/internal/repository"
)

type memDiaryStore struct {
	items map[string]model.Diary
	order []string
	seq   int
}

func newMemDiaryStore() *memDiaryStore {
	return &memDiaryStore{
		items: make(map[string]model.Diary),
	}
}

func (m *memDiaryStore) List(_ context.Context, filter model.DiaryFilter) ([]model.Diary, error) {
	out := make([]model.Diary, 0)
	for i := len(m.order) - 1; i >= 0; i-- {
		d, ok := m.items[m.order[i]]
		if !ok {
			continue
		}
		if filter.Mood != "" && filter.Mood != "all" && d.Mood != filter.Mood {
			continue
		}
		if filter.Favorites && !d.IsFavorite {
			continue
		}
		if filter.Search != "" {
			q := strings.ToLower(filter.Search)
			if !strings.Contains(strings.ToLower(d.Title), q) && !strings.Contains(strings.ToLower(d.Content), q) {
				continue
			}
		}
		out = append(out, d)
	}
	return out, nil
}

func (m *memDiaryStore) Count(_ context.Context) (int, error) {
	return len(m.items), nil
}

func (m *memDiaryStore) GetByID(_ context.Context, id string) (model.Diary, error) {
	d, ok := m.items[id]
	if !ok {
		return model.Diary{}, repository.ErrNotFound
	}
	return d, nil
}

func (m *memDiaryStore) Create(_ context.Context, d model.Diary) (model.Diary, error) {
	m.seq++
	id := fmt.Sprintf("00000000-0000-0000-0000-%012d", m.seq)
	now := time.Now().UTC()
	d.ID = id
	d.CreatedAt = now
	d.UpdatedAt = now
	m.items[id] = d
	m.order = append(m.order, id)
	return d, nil
}

func (m *memDiaryStore) Update(_ context.Context, d model.Diary) (model.Diary, error) {
	if _, ok := m.items[d.ID]; !ok {
		return model.Diary{}, repository.ErrNotFound
	}
	d.UpdatedAt = time.Now().UTC()
	m.items[d.ID] = d
	return d, nil
}

func (m *memDiaryStore) ToggleFavorite(_ context.Context, id string) (model.Diary, error) {
	d, ok := m.items[id]
	if !ok {
		return model.Diary{}, repository.ErrNotFound
	}
	d.IsFavorite = !d.IsFavorite
	m.items[id] = d
	return d, nil
}

func (m *memDiaryStore) Delete(_ context.Context, id string) error {
	if _, ok := m.items[id]; !ok {
		return repository.ErrNotFound
	}
	delete(m.items, id)
	return nil
}

func (m *memDiaryStore) Stats(_ context.Context) (model.DiaryStats, error) {
	stats := model.DiaryStats{
		TotalCount:    len(m.items),
		MoodBreakdown: make(map[string]int),
	}
	for _, d := range m.items {
		if d.IsFavorite {
			stats.FavoriteCount++
		}
		stats.MoodBreakdown[d.Mood]++
	}
	return stats, nil
}

func TestDiaryLifecycleHandlers(t *testing.T) {
	store := newMemDiaryStore()
	h := NewDiaryHandler(store, nil)
	mux := http.NewServeMux()
	h.RegisterRoutes(mux)

	// 1. Seed sample diaries
	reqSeed := httptest.NewRequest(http.MethodPost, "/api/diaries/seed", nil)
	resSeed := httptest.NewRecorder()
	mux.ServeHTTP(resSeed, reqSeed)
	if resSeed.Code != http.StatusCreated {
		t.Fatalf("expected 201 from seed, got %d: %s", resSeed.Code, resSeed.Body.String())
	}

	// 2. Create a custom diary entry
	body := `{"title":"Đêm Ngân Hà","content":"Mỗi dòng chữ trở thành một tinh hà.","mood":"happy","tags":["galaxy"]}`
	reqCreate := httptest.NewRequest(http.MethodPost, "/api/diaries", bytes.NewBufferString(body))
	resCreate := httptest.NewRecorder()
	mux.ServeHTTP(resCreate, reqCreate)
	if resCreate.Code != http.StatusCreated {
		t.Fatalf("expected 201 from create, got %d: %s", resCreate.Code, resCreate.Body.String())
	}

	var created model.Diary
	if err := json.Unmarshal(resCreate.Body.Bytes(), &created); err != nil {
		t.Fatalf("failed to decode created diary: %v", err)
	}
	if created.ID == "" || created.OrbitRadius <= 0 {
		t.Fatalf("expected assigned ID and positive orbit radius, got %+v", created)
	}

	// 3. Filter list by mood=happy
	reqList := httptest.NewRequest(http.MethodGet, "/api/diaries?mood=happy", nil)
	resList := httptest.NewRecorder()
	mux.ServeHTTP(resList, reqList)
	if resList.Code != http.StatusOK {
		t.Fatalf("expected 200 from list, got %d", resList.Code)
	}

	// 4. Toggle favorite
	reqFav := httptest.NewRequest(http.MethodPatch, "/api/diaries/"+created.ID+"/favorite", nil)
	resFav := httptest.NewRecorder()
	mux.ServeHTTP(resFav, reqFav)
	if resFav.Code != http.StatusOK {
		t.Fatalf("expected 200 from favorite toggle, got %d", resFav.Code)
	}

	// 5. Invalid UUID returns 400
	reqBadID := httptest.NewRequest(http.MethodGet, "/api/diaries/not-a-uuid", nil)
	resBadID := httptest.NewRecorder()
	mux.ServeHTTP(resBadID, reqBadID)
	if resBadID.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for invalid UUID, got %d", resBadID.Code)
	}

	// 6. Delete created diary
	reqDel := httptest.NewRequest(http.MethodDelete, "/api/diaries/"+created.ID, nil)
	resDel := httptest.NewRecorder()
	mux.ServeHTTP(resDel, reqDel)
	if resDel.Code != http.StatusOK {
		t.Fatalf("expected 200 from delete, got %d", resDel.Code)
	}
}
