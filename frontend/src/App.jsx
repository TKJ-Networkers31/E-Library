import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Search,
  Plus,
  Library,
  Users,
  BookMarked,
  RefreshCw,
  Pencil,
  Trash2,
  ArrowLeftRight,
  X,
  CheckCircle2,
  AlertCircle,
  Layers3,
} from "lucide-react";

const API = "/api";

async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  if (!response.ok) {
    let message = `Request gagal (${response.status})`;
    try {
      const body = await response.json();
      message = body.detail || message;
    } catch {
      // kosong
    }
    throw new Error(message);
  }
  if (response.status === 204) return null;
  return response.json();
}

const emptyForm = {
  title: "",
  author: "",
  isbn: "",
  category: "Umum",
  publisher: "",
  publication_year: "",
  description: "",
  total_copies: 1,
};

function App() {
  const [books, setBooks] = useState([]);
  const [stats, setStats] = useState(null);
  const [loans, setLoans] = useState([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Semua");
  const [activeTab, setActiveTab] = useState("catalog");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [borrowBook, setBorrowBook] = useState(null);
  const [borrower, setBorrower] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [bookData, statsData, loanData] = await Promise.all([
        request("/books"),
        request("/stats"),
        request("/loans?active_only=true"),
      ]);
      setBooks(bookData);
      setStats(statsData);
      setLoans(loanData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const categories = useMemo(
    () => ["Semua", ...new Set(books.map((book) => book.category))],
    [books],
  );

  const filteredBooks = useMemo(() => {
    const term = query.toLowerCase().trim();
    return books.filter((book) => {
      const matchesText =
        !term ||
        [book.title, book.author, book.isbn || ""].some((value) =>
          value.toLowerCase().includes(term),
        );
      const matchesCategory =
        category === "Semua" || book.category === category;
      return matchesText && matchesCategory;
    });
  }, [books, query, category]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setModal(true);
  }

  function openEdit(book) {
    setEditing(book);
    setForm({
      ...book,
      publication_year: book.publication_year || "",
    });
    setModal(true);
  }

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function saveBook(event) {
    event.preventDefault();
    const payload = {
      ...form,
      isbn: form.isbn || null,
      publisher: form.publisher || null,
      publication_year: form.publication_year
        ? Number(form.publication_year)
        : null,
      total_copies: Number(form.total_copies),
    };
    try {
      await request(editing ? `/books/${editing.id}` : "/books", {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      setNotice(
        editing
          ? "Data buku berhasil diperbarui."
          : "Buku berhasil ditambahkan.",
      );
      setModal(false);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteBook(book) {
    if (!window.confirm(`Hapus buku "${book.title}"?`)) return;
    try {
      await request(`/books/${book.id}`, { method: "DELETE" });
      setNotice("Buku berhasil dihapus.");
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitBorrow(event) {
    event.preventDefault();
    try {
      await request("/loans", {
        method: "POST",
        body: JSON.stringify({
          book_id: borrowBook.id,
          borrower_name: borrower,
        }),
      });
      setNotice(`Peminjaman "${borrowBook.title}" berhasil dicatat.`);
      setBorrowBook(null);
      setBorrower("");
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function returnBook(loan) {
    try {
      await request(`/loans/${loan.id}/return`, { method: "POST" });
      setNotice("Pengembalian buku berhasil dicatat.");
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <BookOpen size={22} />
          </div>
          <div>
            <strong>e-library</strong>
            <span>MANAGEMENT SYSTEM</span>
          </div>
        </div>
        <div className="side-label">MENU UTAMA</div>
        <button
          className={`nav-item ${activeTab === "catalog" ? "active" : ""}`}
          onClick={() => setActiveTab("catalog")}
        >
          <Library size={18} /> Katalog Buku
        </button>
        <button
          className={`nav-item ${activeTab === "loans" ? "active" : ""}`}
          onClick={() => setActiveTab("loans")}
        >
          <ArrowLeftRight size={18} /> Peminjaman
          {loans.length > 0 && (
            <span className="nav-count">{loans.length}</span>
          )}
        </button>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <Layers3 size={17} />
            <span>
              Digital Library
              <br />
              <small>Manage your collection</small>
            </span>
          </div>
          <span className="version">E-Library v1.0.0</span>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="eyebrow">LIBRARY MANAGEMENT</span>
            <h1>
              {activeTab === "catalog" ? "Katalog Buku" : "Peminjaman Buku"}
            </h1>
          </div>
          <button className="icon-button" onClick={loadData} title="Refresh">
            <RefreshCw size={18} />
          </button>
        </header>

        {error && (
          <div className="alert error-alert">
            <AlertCircle size={18} />
            {error}
            <button onClick={() => setError("")}>
              <X size={16} />
            </button>
          </div>
        )}
        {notice && (
          <div className="alert success-alert">
            <CheckCircle2 size={18} />
            {notice}
          </div>
        )}

        {activeTab === "catalog" ? (
          <>
            <section className="stats-grid">
              <Stat
                icon={<BookOpen />}
                label="Judul Buku"
                value={stats?.total_titles ?? "—"}
              />
              <Stat
                icon={<BookMarked />}
                label="Total Eksemplar"
                value={stats?.total_copies ?? "—"}
              />
              <Stat
                icon={<Users />}
                label="Sedang Dipinjam"
                value={stats?.active_loans ?? "—"}
              />
              <Stat
                icon={<Library />}
                label="Tersedia"
                value={stats?.available_copies ?? "—"}
              />
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Koleksi Perpustakaan</h2>
                  <p>Kelola dan telusuri koleksi buku.</p>
                </div>
                <button className="primary-button" onClick={openCreate}>
                  <Plus size={17} /> Tambah Buku
                </button>
              </div>
              <div className="toolbar">
                <div className="search-box">
                  <Search size={18} />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari judul, penulis, atau ISBN..."
                  />
                </div>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  aria-label="Filter kategori"
                >
                  {categories.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </div>

              {loading ? (
                <div className="empty-state">Memuat koleksi buku...</div>
              ) : filteredBooks.length === 0 ? (
                <div className="empty-state">
                  <BookOpen size={30} />
                  <strong>Belum ada buku ditemukan</strong>
                  <span>Tambahkan buku atau ubah kata pencarian.</span>
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>JUDUL & PENULIS</th>
                        <th>KATEGORI</th>
                        <th>ISBN</th>
                        <th>STOK</th>
                        <th className="right">AKSI</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBooks.map((book) => (
                        <tr key={book.id}>
                          <td>
                            <div className="book-title">{book.title}</div>
                            <div className="muted">{book.author}</div>
                          </td>
                          <td>
                            <span className="category-pill">
                              {book.category}
                            </span>
                          </td>
                          <td className="muted">{book.isbn || "—"}</td>
                          <td>
                            <span
                              className={`stock ${book.available_copies === 0 ? "out" : ""}`}
                            >
                              {book.available_copies}/{book.total_copies}
                            </span>
                          </td>
                          <td>
                            <div className="actions">
                              <button
                                className="action-button borrow"
                                disabled={book.available_copies < 1}
                                onClick={() => setBorrowBook(book)}
                                title="Pinjam"
                              >
                                <ArrowLeftRight size={16} />
                              </button>
                              <button
                                className="action-button"
                                onClick={() => openEdit(book)}
                                title="Edit"
                              >
                                <Pencil size={16} />
                              </button>
                              <button
                                className="action-button danger"
                                onClick={() => deleteBook(book)}
                                title="Hapus"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="panel-footer">
                Menampilkan {filteredBooks.length} dari {books.length} judul
                buku
              </div>
            </section>
          </>
        ) : (
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Peminjaman Aktif</h2>
                <p>Daftar buku yang belum dikembalikan.</p>
              </div>
            </div>
            {loans.length === 0 ? (
              <div className="empty-state">
                <BookMarked size={30} />
                <strong>Tidak ada peminjaman aktif</strong>
                <span>Peminjaman baru akan muncul di halaman ini.</span>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>PEMINJAM</th>
                      <th>ID BUKU</th>
                      <th>TANGGAL PINJAM</th>
                      <th className="right">AKSI</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loans.map((loan) => (
                      <tr key={loan.id}>
                        <td>
                          <div className="book-title">{loan.borrower_name}</div>
                          <div className="muted">Loan #{loan.id}</div>
                        </td>
                        <td>Book #{loan.book_id}</td>
                        <td className="muted">
                          {new Date(loan.borrowed_at).toLocaleString("id-ID")}
                        </td>
                        <td>
                          <div className="actions">
                            <button
                              className="primary-button small"
                              onClick={() => returnBook(loan)}
                            >
                              Kembalikan
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>

      {modal && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => e.target === e.currentTarget && setModal(false)}
        >
          <form className="modal" onSubmit={saveBook}>
            <div className="modal-header">
              <div>
                <h2>{editing ? "Edit Buku" : "Tambah Buku"}</h2>
                <p>Lengkapi informasi koleksi buku.</p>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="form-grid">
              <label className="full">
                Judul Buku
                <input
                  name="title"
                  value={form.title}
                  onChange={updateField}
                  required
                  maxLength="200"
                />
              </label>
              <label>
                Penulis
                <input
                  name="author"
                  value={form.author}
                  onChange={updateField}
                  required
                />
              </label>
              <label>
                ISBN
                <input
                  name="isbn"
                  value={form.isbn || ""}
                  onChange={updateField}
                />
              </label>
              <label>
                Kategori
                <input
                  name="category"
                  value={form.category}
                  onChange={updateField}
                  required
                />
              </label>
              <label>
                Penerbit
                <input
                  name="publisher"
                  value={form.publisher || ""}
                  onChange={updateField}
                />
              </label>
              <label>
                Tahun Terbit
                <input
                  type="number"
                  name="publication_year"
                  value={form.publication_year}
                  onChange={updateField}
                />
              </label>
              <label>
                Jumlah Eksemplar
                <input
                  type="number"
                  name="total_copies"
                  min="1"
                  value={form.total_copies}
                  onChange={updateField}
                  required
                />
              </label>
              <label className="full">
                Deskripsi
                <textarea
                  name="description"
                  value={form.description || ""}
                  onChange={updateField}
                  rows="3"
                />
              </label>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setModal(false)}
              >
                Batal
              </button>
              <button className="primary-button" type="submit">
                {editing ? "Simpan Perubahan" : "Simpan Buku"}
              </button>
            </div>
          </form>
        </div>
      )}

      {borrowBook && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) =>
            e.target === e.currentTarget && setBorrowBook(null)
          }
        >
          <form className="modal compact-modal" onSubmit={submitBorrow}>
            <div className="modal-header">
              <div>
                <h2>Pinjam Buku</h2>
                <p>{borrowBook.title}</p>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setBorrowBook(null)}
              >
                <X size={18} />
              </button>
            </div>
            <label>
              Nama Peminjam
              <input
                value={borrower}
                onChange={(e) => setBorrower(e.target.value)}
                required
                autoFocus
              />
            </label>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setBorrowBook(null)}
              >
                Batal
              </button>
              <button className="primary-button" type="submit">
                Konfirmasi Pinjam
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function Stat({ icon, label, value }) {
  return (
    <div className="stat-card">
      <div className="stat-icon">{icon}</div>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </div>
  );
}

export default App;
