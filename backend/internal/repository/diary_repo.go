package repository

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"cosmic-diary/internal/model"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrNotFound = errors.New("diary entry not found")

// DiaryStore defines persistence operations for diary nebulae.
type DiaryStore interface {
	List(ctx context.Context, filter model.DiaryFilter) ([]model.Diary, error)
	Count(ctx context.Context) (int, error)
	GetByID(ctx context.Context, id string) (model.Diary, error)
	Create(ctx context.Context, d model.Diary) (model.Diary, error)
	Update(ctx context.Context, d model.Diary) (model.Diary, error)
	ToggleFavorite(ctx context.Context, id string) (model.Diary, error)
	Delete(ctx context.Context, id string) error
	Stats(ctx context.Context) (model.DiaryStats, error)
}

// PostgresDiaryRepo implements DiaryStore backed by PostgreSQL.
type PostgresDiaryRepo struct {
	pool *pgxpool.Pool
}

// NewPostgresDiaryRepo returns a new PostgreSQL-backed DiaryStore.
func NewPostgresDiaryRepo(pool *pgxpool.Pool) *PostgresDiaryRepo {
	return &PostgresDiaryRepo{pool: pool}
}

const selectDiaryColumns = `
	id::text, title, content, mood, tags, nebula_type,
	color_primary, color_secondary, orbit_radius, orbit_speed,
	orbit_angle, orbit_inclination, size, is_favorite,
	entry_date, created_at, updated_at
`

func scanDiary(row pgx.Row) (model.Diary, error) {
	var d model.Diary
	err := row.Scan(
		&d.ID,
		&d.Title,
		&d.Content,
		&d.Mood,
		&d.Tags,
		&d.NebulaType,
		&d.ColorPrimary,
		&d.ColorSecondary,
		&d.OrbitRadius,
		&d.OrbitSpeed,
		&d.OrbitAngle,
		&d.OrbitInclination,
		&d.Size,
		&d.IsFavorite,
		&d.EntryDate,
		&d.CreatedAt,
		&d.UpdatedAt,
	)
	if d.Tags == nil {
		d.Tags = []string{}
	}
	return d, err
}

func (r *PostgresDiaryRepo) List(ctx context.Context, filter model.DiaryFilter) ([]model.Diary, error) {
	var conditions []string
	var args []any

	if m := strings.TrimSpace(filter.Mood); m != "" && m != "all" {
		args = append(args, m)
		conditions = append(conditions, fmt.Sprintf("mood = $%d", len(args)))
	}
	if filter.Favorites {
		conditions = append(conditions, "is_favorite = TRUE")
	}
	if s := strings.TrimSpace(filter.Search); s != "" {
		args = append(args, "%"+s+"%")
		idx := len(args)
		conditions = append(conditions, fmt.Sprintf("(title ILIKE $%d OR content ILIKE $%d OR EXISTS (SELECT 1 FROM unnest(tags) AS t WHERE t ILIKE $%d))", idx, idx, idx))
	}

	query := "SELECT " + selectDiaryColumns + " FROM diaries"
	if len(conditions) > 0 {
		query += " WHERE " + strings.Join(conditions, " AND ")
	}
	query += " ORDER BY entry_date DESC, created_at DESC"

	rows, err := r.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("query diaries: %w", err)
	}
	defer rows.Close()

	diaries := make([]model.Diary, 0)
	for rows.Next() {
		d, err := scanDiary(rows)
		if err != nil {
			return nil, fmt.Errorf("scan diary: %w", err)
		}
		diaries = append(diaries, d)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate diaries: %w", err)
	}
	return diaries, nil
}

func (r *PostgresDiaryRepo) Count(ctx context.Context) (int, error) {
	var count int
	if err := r.pool.QueryRow(ctx, "SELECT COUNT(*) FROM diaries").Scan(&count); err != nil {
		return 0, fmt.Errorf("count diaries: %w", err)
	}
	return count, nil
}

func (r *PostgresDiaryRepo) GetByID(ctx context.Context, id string) (model.Diary, error) {
	query := "SELECT " + selectDiaryColumns + " FROM diaries WHERE id = $1::uuid"
	d, err := scanDiary(r.pool.QueryRow(ctx, query, id))
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return model.Diary{}, ErrNotFound
		}
		return model.Diary{}, fmt.Errorf("get diary %s: %w", id, err)
	}
	return d, nil
}

func (r *PostgresDiaryRepo) Create(ctx context.Context, d model.Diary) (model.Diary, error) {
	query := `
		INSERT INTO diaries (
			title, content, mood, tags, nebula_type,
			color_primary, color_secondary, orbit_radius, orbit_speed,
			orbit_angle, orbit_inclination, size, is_favorite, entry_date
		) VALUES (
			$1, $2, $3, $4, $5,
			$6, $7, $8, $9,
			$10, $11, $12, $13, $14
		)
		RETURNING ` + selectDiaryColumns

	created, err := scanDiary(r.pool.QueryRow(
		ctx, query,
		d.Title, d.Content, d.Mood, d.Tags, d.NebulaType,
		d.ColorPrimary, d.ColorSecondary, d.OrbitRadius, d.OrbitSpeed,
		d.OrbitAngle, d.OrbitInclination, d.Size, d.IsFavorite, d.EntryDate,
	))
	if err != nil {
		return model.Diary{}, fmt.Errorf("insert diary: %w", err)
	}
	return created, nil
}

func (r *PostgresDiaryRepo) Update(ctx context.Context, d model.Diary) (model.Diary, error) {
	query := `
		UPDATE diaries SET
			title = $2,
			content = $3,
			mood = $4,
			tags = $5,
			nebula_type = $6,
			color_primary = $7,
			color_secondary = $8,
			orbit_radius = $9,
			orbit_speed = $10,
			orbit_angle = $11,
			orbit_inclination = $12,
			size = $13,
			is_favorite = $14,
			entry_date = $15,
			updated_at = NOW()
		WHERE id = $1::uuid
		RETURNING ` + selectDiaryColumns

	updated, err := scanDiary(r.pool.QueryRow(
		ctx, query,
		d.ID, d.Title, d.Content, d.Mood, d.Tags, d.NebulaType,
		d.ColorPrimary, d.ColorSecondary, d.OrbitRadius, d.OrbitSpeed,
		d.OrbitAngle, d.OrbitInclination, d.Size, d.IsFavorite, d.EntryDate,
	))
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return model.Diary{}, ErrNotFound
		}
		return model.Diary{}, fmt.Errorf("update diary %s: %w", d.ID, err)
	}
	return updated, nil
}

func (r *PostgresDiaryRepo) ToggleFavorite(ctx context.Context, id string) (model.Diary, error) {
	query := `
		UPDATE diaries SET
			is_favorite = NOT is_favorite,
			updated_at = NOW()
		WHERE id = $1::uuid
		RETURNING ` + selectDiaryColumns

	updated, err := scanDiary(r.pool.QueryRow(ctx, query, id))
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return model.Diary{}, ErrNotFound
		}
		return model.Diary{}, fmt.Errorf("toggle favorite %s: %w", id, err)
	}
	return updated, nil
}

func (r *PostgresDiaryRepo) Delete(ctx context.Context, id string) error {
	tag, err := r.pool.Exec(ctx, "DELETE FROM diaries WHERE id = $1::uuid", id)
	if err != nil {
		return fmt.Errorf("delete diary %s: %w", id, err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (r *PostgresDiaryRepo) Stats(ctx context.Context) (model.DiaryStats, error) {
	stats := model.DiaryStats{
		MoodBreakdown: make(map[string]int),
	}

	err := r.pool.QueryRow(ctx, `
		SELECT COUNT(*), COALESCE(SUM(CASE WHEN is_favorite THEN 1 ELSE 0 END), 0)
		FROM diaries
	`).Scan(&stats.TotalCount, &stats.FavoriteCount)
	if err != nil {
		return stats, fmt.Errorf("query stats totals: %w", err)
	}

	rows, err := r.pool.Query(ctx, "SELECT mood, COUNT(*) FROM diaries GROUP BY mood")
	if err != nil {
		return stats, fmt.Errorf("query mood breakdown: %w", err)
	}
	defer rows.Close()

	for rows.Next() {
		var mood string
		var cnt int
		if err := rows.Scan(&mood, &cnt); err != nil {
			return stats, fmt.Errorf("scan mood breakdown: %w", err)
		}
		stats.MoodBreakdown[mood] = cnt
	}
	return stats, rows.Err()
}
