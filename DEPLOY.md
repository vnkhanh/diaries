# Hướng dẫn Deploy Ngân Hà Nhật Ký (PostgreSQL + Render + Vercel)

Kiến trúc khi lên mạng gồm 3 phần miễn phí:
1. **Database PostgreSQL**: **Neon** (khuyên dùng) hoặc **Supabase**
2. **Backend Golang**: **Render** (`nhatky/backend`)
3. **Frontend ReactJS**: **Vercel** (`nhatky/frontend`)

---

## Bước 1: Tạo Database PostgreSQL (chọn Neon hoặc Supabase)

### Cách A: Neon (khuyên dùng — kết nối IPv4 sẵn, không cần cấu hình thêm)
1. Vào [neon.tech](https://neon.tech) → tạo tài khoản → **New Project** (đặt tên ví dụ `cosmic-diary`).
2. Ở màn hình **Connection string**, sao chép chuỗi có dạng:
   ```text
   postgresql://neondb_owner:PASSWORD@ep-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   ```
3. Giữ lại chuỗi này để dán vào biến `DATABASE_URL` trên Render ở Bước 3.

### Cách B: Supabase
1. Vào [supabase.com](https://supabase.com) → **New Project**.
2. Vào **Connect** (nút trên thanh trên cùng) → chọn tab **Transaction pooler** hoặc **Session pooler** (cổng `6543` hoặc `5432`) — **KHÔNG dùng Direct connection** vì Render gói free chỉ đi qua IPv4 trong khi Direct connection của Supabase mặc định dùng IPv6.
3. Sao chép chuỗi có dạng:
   ```text
   postgresql://postgres.xxxx:YOUR_DB_PASSWORD@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?sslmode=require
   ```
   *(Thay `[YOUR-PASSWORD]` bằng mật khẩu database bạn đặt khi tạo project).*

> Lưu ý: Bạn **không cần chạy tay file SQL**, vì backend Golang sẽ tự chạy migration `001_init.sql` tạo bảng `diaries` ngay khi khởi động lần đầu!

---

## Bước 2: Đẩy mã nguồn lên GitHub

Mở PowerShell tại thư mục `d:\nhảm nhảm\nhatky`:
```powershell
git init
git add .
git commit -m "Cosmic Diary ready for Render, Vercel, and Neon/Supabase"
```
Tạo một repository mới trên GitHub (ví dụ `cosmic-diary`), rồi đẩy code lên:
```powershell
git branch -M main
git remote add origin https://github.com/<TEN_CUA_BAN>/cosmic-diary.git
git push -u origin main
```
*(File `.gitignore` đã loại trừ `backend/.env`, `node_modules/`, `dist/` nên mật khẩu local không bị lộ lên GitHub).*

---

## Bước 3: Deploy Backend Golang lên Render

1. Đăng nhập [dashboard.render.com](https://dashboard.render.com).
2. **Cách nhanh (dùng Blueprint `render.yaml` có sẵn)**:
   - Chọn **New +** → **Blueprint** → chọn repo GitHub `cosmic-diary` vừa đẩy.
   - Render sẽ đọc file `render.yaml` và hỏi giá trị `DATABASE_URL` → dán chuỗi kết nối Neon/Supabase từ Bước 1.
   - Có thể đổi `DIARY_PASSWORD` từ `vitingtu` sang mật khẩu riêng của bạn.
   - Nhấn **Apply**.
3. **Hoặc tạo thủ công (Web Service)**:
   - **New +** → **Web Service** → chọn repo `cosmic-diary`.
   - **Language**: `Go`
   - **Root Directory**: `backend`
   - **Build Command**: `go build -o server ./cmd/server`
   - **Start Command**: `./server`
   - **Health Check Path**: `/api/health`
   - **Environment Variables**:
     - `DATABASE_URL` = chuỗi Neon/Supabase từ Bước 1
     - `ALLOWED_ORIGIN` = `https://*.vercel.app` (sau khi có domain Vercel chính thức thì thay bằng đúng domain đó, ví dụ `https://cosmic-diary.vercel.app`)
     - `DIARY_PASSWORD` = mật khẩu mở cổng nhật ký (mặc định `vitingtu`)
     - `AUTH_SECRET` = một chuỗi ngẫu nhiên dài (ít nhất 32 ký tự)
4. Sau khi deploy xong, mở thử `https://<ten-service-cua-ban>.onrender.com/api/health` — thấy `{"database":"connected","status":"ok"}` là thành công!

---

## Bước 4: Deploy Frontend ReactJS lên Vercel

1. Đăng nhập [vercel.com](https://vercel.com) → **Add New...** → **Project** → Import repo `cosmic-diary`.
2. Ở phần **Configure Project**:
   - **Framework Preset**: `Vite`
   - **Root Directory**: nhấn **Edit** và chọn **`frontend`** *(rất quan trọng!)*.
3. Mở mục **Environment Variables** và thêm:
   - **Name**: `VITE_API_URL`
   - **Value**: `https://<ten-service-cua-ban>.onrender.com` *(không có dấu `/` ở cuối)*
4. Nhấn **Deploy**.

---

## Bước 5: Khóa chặt CORS (khuyên dùng)

Sau khi Vercel deploy xong và cấp cho bạn link dạng `https://cosmic-diary-abc.vercel.app`:
1. Quay lại Render → chọn service `cosmic-diary-api` → **Environment**.
2. Sửa `ALLOWED_ORIGIN` thành đúng domain Vercel của bạn (không có `/` ở cuối):
   ```text
   https://cosmic-diary-abc.vercel.app
   ```
   *(Hoặc giữ thêm localhost để test: `https://cosmic-diary-abc.vercel.app,http://localhost:5173`)*.
3. Render sẽ tự redeploy lại trong ~1 phút.

> **Lưu ý gói Free của Render:** Nếu 15 phút không có ai truy cập, Render sẽ cho backend ngủ tạm; lần mở đầu tiên có thể mất khoảng 20–40 giây để đánh thức server dậy rồi hoạt động bình thường.
