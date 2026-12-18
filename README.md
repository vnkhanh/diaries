# Ngân Hà Nhật Ký (Cosmic Solar Diary)

Trang web viết nhật ký dưới dạng **dãy ngân hà** — mỗi nhật ký viết ra sẽ trở thành một **tinh hà** (tinh vân xoắn ốc, vòng nhẫn, cụm sao, cánh bướm hoặc siêu tân tinh) chuyển động trên quỹ đạo riêng xoay quanh **Hệ Mặt Trời**.

## Công nghệ sử dụng
- **Backend**: Golang 1.24 (`net/http`, `pgx/v5`)
- **Frontend**: ReactJS 18 + Vite + HTML5 Canvas 2.5D
- **Database**: PostgreSQL 17

## Cấu trúc thư mục
- `backend/`: REST API Golang + auto-migration PostgreSQL
  - `cmd/server/main.go`: Entry point máy chủ API (`:8080`)
  - `internal/db/migrations/001_init.sql`: Schema bảng `diaries`
  - `internal/model/diary.go`: Định nghĩa model, preset tâm trạng và thuật toán tính quỹ đạo Kepler
  - `internal/repository/diary_repo.go`: Truy vấn PostgreSQL bằng `pgxpool`
  - `internal/handler/diary_handler.go`: Các endpoint CRUD, lọc, thống kê và seed mẫu
- `frontend/`: Giao diện ReactJS tương tác ngân hà 60fps
  - `src/components/GalaxyCanvas.jsx`: Render Hệ Mặt Trời (Mặt Trời + 8 hành tinh) và các tinh hà nhật ký
  - `src/components/DiaryModal.jsx`: Tạo/chỉnh sửa nhật ký và chọn hình dáng, màu sắc tinh vân
  - `src/components/DiaryDrawer.jsx`: Đọc chi tiết nhật ký, theo dõi quỹ đạo, đánh dấu yêu thích, xóa
  - `src/components/DiaryListPanel.jsx`: Danh sách tra cứu nhanh các tinh hà nhật ký

## Hướng dẫn cài đặt & chạy

### 1. Khởi tạo cơ sở dữ liệu PostgreSQL
Tạo database `cosmic_diary` trong PostgreSQL (bằng pgAdmin hoặc `psql`):
```sql
CREATE DATABASE cosmic_diary;
```

Sao chép file cấu hình mẫu và điền mật khẩu PostgreSQL của bạn:
```powershell
Copy-Item backend\.env.example backend\.env
```
Sửa `DATABASE_URL` và mật khẩu mở cổng (`DIARY_PASSWORD`, mặc định là `vitingtu`) trong `backend/.env`:
```env
PORT=8080
DATABASE_URL=postgres://postgres:MAT_KHAU_CUA_BAN@localhost:5432/cosmic_diary?sslmode=disable
ALLOWED_ORIGIN=http://localhost:5173
DIARY_PASSWORD=vitingtu
```

### 2. Chạy Backend (Golang)
> Backend sẽ tự động chạy file migration `001_init.sql` để tạo bảng `diaries` ngay khi khởi động.
```powershell
cd backend
go run ./cmd/server
```

### 3. Chạy Frontend (ReactJS)
Mở terminal thứ 2:
```powershell
cd frontend
npm install
npm run dev
```
Sau đó mở trình duyệt tại `http://localhost:5173`. Khi cơ sở dữ liệu còn trống, bạn có thể nhấn **"Tạo 6 tinh hà mẫu"** hoặc **"Viết nhật ký đầu tiên"** để bắt đầu!

## API Endpoints
- `GET /api/health` — Kiểm tra trạng thái API & PostgreSQL
- `GET /api/diaries?mood=&search=&favorites=` — Lấy danh sách tinh hà nhật ký
- `POST /api/diaries` — Tạo nhật ký mới (tự sinh tọa độ & vận tốc quỹ đạo)
- `GET /api/diaries/{id}` — Chi tiết 1 nhật ký
- `PUT /api/diaries/{id}` — Cập nhật nhật ký
- `PATCH /api/diaries/{id}/favorite` — Đánh dấu / bỏ đánh dấu ngôi sao sáng
- `DELETE /api/diaries/{id}` — Xóa nhật ký
- `GET /api/diaries/stats` — Thống kê số lượng theo tâm trạng
- `POST /api/diaries/seed` — Tạo 6 tinh hà mẫu nếu bảng đang trống

## Deploy lên Cloud (Neon/Supabase + Render + Vercel)
Xem hướng dẫn chi tiết từng bước trong file [`DEPLOY.md`](./DEPLOY.md) (kèm sẵn cấu hình [`render.yaml`](./render.yaml) và [`frontend/vercel.json`](./frontend/vercel.json)).
