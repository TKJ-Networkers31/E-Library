# E-Library — Source Code

Aplikasi manajemen perpustakaan elektronik sederhana dengan React + Vite, FastAPI, dan PostgreSQL.

## Fitur

- Dashboard statistik koleksi.
- CRUD katalog buku: tambah, lihat, ubah, hapus.
- Pencarian judul, penulis, dan ISBN.
- Filter kategori.
- Peminjaman buku dan pencatatan pengembalian.
- Perhitungan stok tersedia.
- Validasi ISBN duplikat dan pencegahan peminjaman saat stok habis.
- Dokumentasi API otomatis dari FastAPI.

## Struktur proyek

```text
e-library-source/
├── backend/
│   ├── app/
│   │   ├── database.py
│   │   ├── main.py
│   │   ├── models.py
│   │   └── schemas.py
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── README.md
```

Dockerfile dan Compose sengaja tidak disertakan. Kamu akan membuatnya sendiri sebagai latihan.

## 1. Prasyarat

- Python 3.11+
- Node.js 20+
- PostgreSQL 15+
- npm

## 2. Menyiapkan database

Buat database dan user PostgreSQL (sesuaikan kredensial):

```sql
CREATE USER library_user WITH PASSWORD 'change_me';
CREATE DATABASE e_library OWNER library_user;
```

## 3. Menjalankan backend

Dari direktori `backend`:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Edit `DATABASE_URL` pada `.env` agar cocok dengan PostgreSQL-mu. Kemudian ekspor variabelnya sebelum menjalankan aplikasi:

```bash
set -a
source .env
set +a
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

API berjalan di `http://localhost:8000`.

Dokumentasi:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- Health: `http://localhost:8000/health`

> Tabel dibuat otomatis ketika aplikasi mulai untuk memudahkan praktikum. Untuk sistem produksi, gunakan Alembic untuk database migration.

## 4. Menjalankan frontend

Buka terminal baru, dari direktori `frontend`:

```bash
npm install
npm run dev
```

Vite berjalan di `http://localhost:5173`.

Untuk pengembangan lokal tanpa reverse proxy, tambahkan proxy di `frontend/vite.config.js`:

```js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": "http://localhost:8000",
      "/health": "http://localhost:8000"
    }
  }
});
```

Kemudian restart Vite. Frontend memanggil endpoint relatif `/api`, sehingga saat deployment request diharapkan diarahkan oleh reverse proxy ke backend.

## 5. API Reference

Base path: `/api`

| Method | Endpoint | Keterangan |
|---|---|---|
| GET | `/health` | Health check (di luar `/api`) |
| GET | `/api/books` | Daftar buku |
| POST | `/api/books` | Tambah buku |
| GET | `/api/books/{book_id}` | Detail buku |
| PUT | `/api/books/{book_id}` | Ubah buku |
| DELETE | `/api/books/{book_id}` | Hapus buku |
| GET | `/api/loans` | Daftar peminjaman |
| POST | `/api/loans` | Pinjam buku |
| POST | `/api/loans/{loan_id}/return` | Catat pengembalian |
| GET | `/api/stats` | Statistik perpustakaan |

### Contoh tambah buku

```bash
curl -X POST http://localhost:8000/api/books \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Dasar-Dasar Jaringan Komputer",
    "author": "Budi Santoso",
    "isbn": "9780000000001",
    "category": "Teknologi",
    "publisher": "Penerbit Contoh",
    "publication_year": 2024,
    "description": "Pengenalan jaringan komputer.",
    "total_copies": 3
  }'
```

### Contoh peminjaman

```bash
curl -X POST http://localhost:8000/api/loans \
  -H "Content-Type: application/json" \
  -d '{"book_id": 1, "borrower_name": "Lingga"}'
```

### Contoh pengembalian

```bash
curl -X POST http://localhost:8000/api/loans/1/return
```

### Contoh pencarian

```bash
curl "http://localhost:8000/api/books?q=jaringan"
curl "http://localhost:8000/api/books?category=Teknologi"
curl "http://localhost:8000/api/loans?active_only=true"
```

## 6. Catatan integrasi Docker yang perlu kamu kerjakan

- Backend harus menerima `DATABASE_URL` dari environment.
- Di dalam Docker network, hostname database biasanya nama service Compose, misalnya `db`, bukan `localhost`.
- Backend container mendengarkan port internal `8000`.
- Frontend dibuat dengan build Vite; hasil produksi berada di `dist/`.
- Frontend Nginx harus menyajikan `index.html` dan melakukan SPA fallback.
- Reverse proxy utama meneruskan `/api/` ke backend port `8000`, sedangkan `/` ke frontend.
- Jika frontend dan backend diakses melalui origin yang sama lewat reverse proxy, CORS tidak perlu dibuka untuk semua origin.
- Jangan memasukkan file `.env` berisi password ke Git. Gunakan secret/environment saat deployment.

## 7. Batasan versi praktikum

Ini starter project untuk pembelajaran, bukan sistem produksi siap publik. Belum ada login/role pengguna, denda keterlambatan, reservasi, upload cover, audit log, pagination, atau database migration. Tambahkan autentikasi dan kontrol akses sebelum digunakan oleh banyak pengguna atau dipublikasikan ke internet.
