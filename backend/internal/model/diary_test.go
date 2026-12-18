package model

import (
	"strings"
	"testing"
	"time"
)

func TestBuildDiaryFromCreate_DefaultsAndOrbitalRange(t *testing.T) {
	req := CreateDiaryRequest{
		Title:   "Đêm ngắm sao trên đồi",
		Content: "Bầu trời hôm nay trong vắt, từng dải ngân hà như đang trôi chậm quanh mặt trời.",
		Mood:    "inspired",
		Tags:    []string{"  thiên văn ", "Thiên Văn", "đêm", ""},
	}

	diary, err := BuildDiaryFromCreate(req, 3)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if diary.Mood != "inspired" {
		t.Errorf("expected mood inspired, got %s", diary.Mood)
	}
	if diary.NebulaType != "spiral" {
		t.Errorf("expected default nebula_type spiral, got %s", diary.NebulaType)
	}
	if diary.ColorPrimary != "#34d399" {
		t.Errorf("expected preset primary color #34d399, got %s", diary.ColorPrimary)
	}
	if len(diary.Tags) != 2 || diary.Tags[0] != "thiên văn" || diary.Tags[1] != "đêm" {
		t.Errorf("unexpected normalized tags: %#v", diary.Tags)
	}
	if diary.OrbitRadius < 235 || diary.OrbitRadius > 680 {
		t.Errorf("orbit radius out of galactic band: %v", diary.OrbitRadius)
	}
	if diary.OrbitSpeed <= 0 {
		t.Errorf("orbit speed must be positive: %v", diary.OrbitSpeed)
	}
	if diary.OrbitInclination < 0.15 || diary.OrbitInclination > 0.85 {
		t.Errorf("orbit inclination out of range: %v", diary.OrbitInclination)
	}
}

func TestBuildDiaryFromCreate_ValidationErrors(t *testing.T) {
	_, err := BuildDiaryFromCreate(CreateDiaryRequest{Title: "   ", Content: "abc"}, 0)
	if err == nil {
		t.Fatal("expected error for empty title")
	}

	_, err = BuildDiaryFromCreate(CreateDiaryRequest{Title: "Valid", Content: "   "}, 0)
	if err == nil {
		t.Fatal("expected error for empty content")
	}

	tooLong := strings.Repeat("a", 201)
	_, err = BuildDiaryFromCreate(CreateDiaryRequest{Title: tooLong, Content: "Valid"}, 0)
	if err == nil {
		t.Fatal("expected error for title exceeding 200 runes")
	}
}

func TestApplyUpdate_PreservesAndUpdatesFields(t *testing.T) {
	now := time.Now().UTC()
	existing := Diary{
		ID:               "123",
		Title:            "Old",
		Content:          "Old content",
		Mood:             "peaceful",
		Tags:             []string{"old"},
		NebulaType:       "spiral",
		ColorPrimary:     "#38bdf8",
		ColorSecondary:   "#818cf8",
		OrbitRadius:      300,
		OrbitSpeed:       0.03,
		OrbitAngle:       1.0,
		OrbitInclination: 0.35,
		Size:             1.0,
		IsFavorite:       false,
		EntryDate:        now,
	}

	fav := true
	newRadius := 420.0
	updated, err := ApplyUpdate(existing, UpdateDiaryRequest{
		Title:       "New Title",
		Content:     "New cosmic diary content",
		Mood:        "passionate",
		NebulaType:  "butterfly",
		OrbitRadius: &newRadius,
		IsFavorite:  &fav,
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if updated.Title != "New Title" || updated.Mood != "passionate" || updated.NebulaType != "butterfly" {
		t.Errorf("fields not updated properly: %+v", updated)
	}
	if !updated.IsFavorite {
		t.Errorf("expected IsFavorite true")
	}
	if updated.OrbitRadius != 420.0 {
		t.Errorf("expected OrbitRadius 420.0, got %v", updated.OrbitRadius)
	}
	if updated.OrbitSpeed == 0.03 {
		t.Errorf("expected OrbitSpeed to recalculate with new OrbitRadius")
	}
}
