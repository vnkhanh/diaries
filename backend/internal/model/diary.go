package model

import (
	"errors"
	"hash/fnv"
	"math"
	"strings"
	"time"
)

// MoodPreset defines the default cosmic palette and nebula morphology for a mood.
type MoodPreset struct {
	ColorPrimary   string
	ColorSecondary string
	NebulaType     string
}

var MoodPresets = map[string]MoodPreset{
	"happy": {
		ColorPrimary:   "#fbbf24", // Warm amber gold
		ColorSecondary: "#f97316", // Solar orange
		NebulaType:     "supernova",
	},
	"peaceful": {
		ColorPrimary:   "#38bdf8", // Celestial sky blue
		ColorSecondary: "#818cf8", // Soft indigo
		NebulaType:     "spiral",
	},
	"melancholy": {
		ColorPrimary:   "#a78bfa", // Violet mist
		ColorSecondary: "#4f46e5", // Deep cosmic indigo
		NebulaType:     "ring",
	},
	"passionate": {
		ColorPrimary:   "#fb7185", // Rose nova
		ColorSecondary: "#e11d48", // Crimson nebula
		NebulaType:     "butterfly",
	},
	"inspired": {
		ColorPrimary:   "#34d399", // Aurora emerald
		ColorSecondary: "#22d3ee", // Cyan starlight
		NebulaType:     "spiral",
	},
	"nostalgic": {
		ColorPrimary:   "#e2e8f0", // Moonlight silver
		ColorSecondary: "#c084fc", // Lavender dust
		NebulaType:     "cluster",
	},
}

var ValidNebulaTypes = map[string]bool{
	"spiral":    true,
	"ring":      true,
	"cluster":   true,
	"butterfly": true,
	"supernova": true,
}

// Diary represents a single journal entry rendered as an orbiting nebula around the Solar System.
type Diary struct {
	ID               string    `json:"id"`
	Title            string    `json:"title"`
	Content          string    `json:"content"`
	Mood             string    `json:"mood"`
	Tags             []string  `json:"tags"`
	NebulaType       string    `json:"nebula_type"`
	ColorPrimary     string    `json:"color_primary"`
	ColorSecondary   string    `json:"color_secondary"`
	OrbitRadius      float64   `json:"orbit_radius"`
	OrbitSpeed       float64   `json:"orbit_speed"`
	OrbitAngle       float64   `json:"orbit_angle"`
	OrbitInclination float64   `json:"orbit_inclination"`
	Size             float64   `json:"size"`
	IsFavorite       bool      `json:"is_favorite"`
	EntryDate        time.Time `json:"entry_date"`
	CreatedAt        time.Time `json:"created_at"`
	UpdatedAt        time.Time `json:"updated_at"`
}

// CreateDiaryRequest is the payload for creating a new diary nebula.
type CreateDiaryRequest struct {
	Title            string     `json:"title"`
	Content          string     `json:"content"`
	Mood             string     `json:"mood"`
	Tags             []string   `json:"tags"`
	NebulaType       string     `json:"nebula_type"`
	ColorPrimary     string     `json:"color_primary"`
	ColorSecondary   string     `json:"color_secondary"`
	OrbitRadius      *float64   `json:"orbit_radius,omitempty"`
	OrbitSpeed       *float64   `json:"orbit_speed,omitempty"`
	OrbitAngle       *float64   `json:"orbit_angle,omitempty"`
	OrbitInclination *float64   `json:"orbit_inclination,omitempty"`
	Size             *float64   `json:"size,omitempty"`
	IsFavorite       bool       `json:"is_favorite"`
	EntryDate        *time.Time `json:"entry_date,omitempty"`
}

// UpdateDiaryRequest is the payload for updating an existing diary nebula.
type UpdateDiaryRequest struct {
	Title            string     `json:"title"`
	Content          string     `json:"content"`
	Mood             string     `json:"mood"`
	Tags             []string   `json:"tags"`
	NebulaType       string     `json:"nebula_type"`
	ColorPrimary     string     `json:"color_primary"`
	ColorSecondary   string     `json:"color_secondary"`
	OrbitRadius      *float64   `json:"orbit_radius,omitempty"`
	OrbitSpeed       *float64   `json:"orbit_speed,omitempty"`
	OrbitAngle       *float64   `json:"orbit_angle,omitempty"`
	OrbitInclination *float64   `json:"orbit_inclination,omitempty"`
	Size             *float64   `json:"size,omitempty"`
	IsFavorite       *bool      `json:"is_favorite,omitempty"`
	EntryDate        *time.Time `json:"entry_date,omitempty"`
}

// DiaryFilter represents query parameters for listing diaries.
type DiaryFilter struct {
	Mood      string
	Search    string
	Favorites bool
}

// DiaryStats summarizes the user's galaxy of diaries.
type DiaryStats struct {
	TotalCount     int            `json:"total_count"`
	FavoriteCount  int            `json:"favorite_count"`
	MoodBreakdown  map[string]int `json:"mood_breakdown"`
}

// NormalizeAndValidate validates diary fields, normalizes mood/tags, and assigns cosmic parameters.
func BuildDiaryFromCreate(req CreateDiaryRequest, existingCount int) (Diary, error) {
	title := strings.TrimSpace(req.Title)
	content := strings.TrimSpace(req.Content)
	if title == "" {
		return Diary{}, errors.New("tiêu đề nhật ký không được để trống")
	}
	if len([]rune(title)) > 200 {
		return Diary{}, errors.New("tiêu đề nhật ký tối đa 200 ký tự")
	}
	if content == "" {
		return Diary{}, errors.New("nội dung nhật ký không được để trống")
	}

	mood := normalizeMood(req.Mood)
	preset := MoodPresets[mood]

	nebulaType := strings.ToLower(strings.TrimSpace(req.NebulaType))
	if !ValidNebulaTypes[nebulaType] {
		nebulaType = preset.NebulaType
	}

	colorPrimary := sanitizeHexColor(req.ColorPrimary, preset.ColorPrimary)
	colorSecondary := sanitizeHexColor(req.ColorSecondary, preset.ColorSecondary)
	tags := normalizeTags(req.Tags)

	entryDate := time.Now().UTC()
	if req.EntryDate != nil && !req.EntryDate.IsZero() {
		entryDate = req.EntryDate.UTC()
	}

	// Deterministic seed from title + entry date + count so every new diary gets a unique orbital slot.
	seed := hashSeed(title, entryDate, existingCount)

	orbitRadius := assignOrbitRadius(existingCount, seed)
	if req.OrbitRadius != nil && *req.OrbitRadius >= 190 && *req.OrbitRadius <= 950 {
		orbitRadius = *req.OrbitRadius
	}

	// Kepler-inspired angular speed (radians/sec) so inner nebulae orbit briskly and outer ones glide smoothly.
	orbitSpeed := keplerSpeed(orbitRadius)
	if req.OrbitSpeed != nil && *req.OrbitSpeed > 0 && *req.OrbitSpeed <= 1.0 {
		orbitSpeed = *req.OrbitSpeed
	}

	// Golden-angle distribution around the solar system to avoid clustering.
	orbitAngle := math.Mod(float64(existingCount)*2.399963229728653+float64(seed%1000)/1000.0*0.6, 2*math.Pi)
	if req.OrbitAngle != nil {
		orbitAngle = math.Mod(*req.OrbitAngle, 2*math.Pi)
		if orbitAngle < 0 {
			orbitAngle += 2 * math.Pi
		}
	}

	// Inclination squashes the projected 2.5D ellipse (0.28..0.52) for a natural galactic disc look.
	inclination := 0.30 + float64((seed>>8)%22)/100.0
	if req.OrbitInclination != nil && *req.OrbitInclination >= 0.15 && *req.OrbitInclination <= 0.85 {
		inclination = *req.OrbitInclination
	}

	size := computeNebulaSize(content, req.IsFavorite)
	if req.Size != nil && *req.Size >= 0.6 && *req.Size <= 2.4 {
		size = *req.Size
	}

	return Diary{
		Title:            title,
		Content:          content,
		Mood:             mood,
		Tags:             tags,
		NebulaType:       nebulaType,
		ColorPrimary:     colorPrimary,
		ColorSecondary:   colorSecondary,
		OrbitRadius:      orbitRadius,
		OrbitSpeed:       orbitSpeed,
		OrbitAngle:       orbitAngle,
		OrbitInclination: inclination,
		Size:             size,
		IsFavorite:       req.IsFavorite,
		EntryDate:        entryDate,
	}, nil
}

// ApplyUpdate validates and applies an UpdateDiaryRequest onto an existing Diary.
func ApplyUpdate(existing Diary, req UpdateDiaryRequest) (Diary, error) {
	title := strings.TrimSpace(req.Title)
	content := strings.TrimSpace(req.Content)
	if title == "" {
		return Diary{}, errors.New("tiêu đề nhật ký không được để trống")
	}
	if len([]rune(title)) > 200 {
		return Diary{}, errors.New("tiêu đề nhật ký tối đa 200 ký tự")
	}
	if content == "" {
		return Diary{}, errors.New("nội dung nhật ký không được để trống")
	}

	mood := normalizeMood(req.Mood)
	preset := MoodPresets[mood]

	nebulaType := strings.ToLower(strings.TrimSpace(req.NebulaType))
	if !ValidNebulaTypes[nebulaType] {
		nebulaType = existing.NebulaType
	}

	colorPrimary := sanitizeHexColor(req.ColorPrimary, preset.ColorPrimary)
	colorSecondary := sanitizeHexColor(req.ColorSecondary, preset.ColorSecondary)

	updated := existing
	updated.Title = title
	updated.Content = content
	updated.Mood = mood
	updated.Tags = normalizeTags(req.Tags)
	updated.NebulaType = nebulaType
	updated.ColorPrimary = colorPrimary
	updated.ColorSecondary = colorSecondary

	if req.OrbitRadius != nil && *req.OrbitRadius >= 190 && *req.OrbitRadius <= 950 {
		updated.OrbitRadius = *req.OrbitRadius
		if req.OrbitSpeed == nil {
			updated.OrbitSpeed = keplerSpeed(updated.OrbitRadius)
		}
	}
	if req.OrbitSpeed != nil && *req.OrbitSpeed > 0 && *req.OrbitSpeed <= 1.0 {
		updated.OrbitSpeed = *req.OrbitSpeed
	}
	if req.OrbitAngle != nil {
		angle := math.Mod(*req.OrbitAngle, 2*math.Pi)
		if angle < 0 {
			angle += 2 * math.Pi
		}
		updated.OrbitAngle = angle
	}
	if req.OrbitInclination != nil && *req.OrbitInclination >= 0.15 && *req.OrbitInclination <= 0.85 {
		updated.OrbitInclination = *req.OrbitInclination
	}
	if req.IsFavorite != nil {
		updated.IsFavorite = *req.IsFavorite
	}
	if req.Size != nil && *req.Size >= 0.6 && *req.Size <= 2.4 {
		updated.Size = *req.Size
	} else {
		updated.Size = computeNebulaSize(content, updated.IsFavorite)
	}
	if req.EntryDate != nil && !req.EntryDate.IsZero() {
		updated.EntryDate = req.EntryDate.UTC()
	}

	return updated, nil
}

func normalizeMood(mood string) string {
	m := strings.ToLower(strings.TrimSpace(mood))
	if _, ok := MoodPresets[m]; ok {
		return m
	}
	return "peaceful"
}

func normalizeTags(raw []string) []string {
	if len(raw) == 0 {
		return []string{}
	}
	seen := make(map[string]bool, len(raw))
	out := make([]string, 0, len(raw))
	for _, t := range raw {
		trimmed := strings.TrimSpace(t)
		if trimmed == "" || seen[strings.ToLower(trimmed)] {
			continue
		}
		seen[strings.ToLower(trimmed)] = true
		out = append(out, trimmed)
		if len(out) >= 10 {
			break
		}
	}
	return out
}

func sanitizeHexColor(input string, fallback string) string {
	c := strings.TrimSpace(input)
	if len(c) != 7 || c[0] != '#' {
		return fallback
	}
	for i := 1; i < 7; i++ {
		ch := c[i]
		isHex := (ch >= '0' && ch <= '9') || (ch >= 'a' && ch <= 'f') || (ch >= 'A' && ch <= 'F')
		if !isHex {
			return fallback
		}
	}
	return strings.ToLower(c)
}

func hashSeed(title string, entryDate time.Time, count int) uint64 {
	h := fnv.New64a()
	_, _ = h.Write([]byte(title))
	_, _ = h.Write([]byte(entryDate.Format(time.RFC3339Nano)))
	_, _ = h.Write([]byte{byte(count), byte(count >> 8)})
	return h.Sum64()
}

func assignOrbitRadius(existingCount int, seed uint64) float64 {
	// Solar system inner planets sit within ~45..210px; diary nebulae orbit in the outer galactic disc (235..680px).
	const minRadius = 235.0
	const span = 445.0
	// Spread orbits across bands using golden ratio fractional part + minor jitter.
	frac := math.Mod(float64(existingCount)*0.618033988749895+float64(seed%100)/1000.0, 1.0)
	return math.Round((minRadius+frac*span)*100) / 100
}

func keplerSpeed(radius float64) float64 {
	if radius < 100 {
		radius = 100
	}
	// Radians per second at 1x speed: ~0.045 at r=235, ~0.009 at r=680.
	speed := 160.0 / math.Pow(radius, 1.5)
	return math.Round(speed*10000) / 10000
}

func computeNebulaSize(content string, isFavorite bool) float64 {
	runeLen := len([]rune(content))
	size := 0.88 + math.Min(float64(runeLen)/900.0, 0.72)
	if isFavorite {
		size += 0.18
	}
	return math.Round(size*100) / 100
}
