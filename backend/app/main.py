from datetime import datetime, timezone
import os
from fastapi import FastAPI, Depends, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from .database import Base, engine, get_db
from . import models, schemas

# For this learning project, tables are created automatically on startup.
# For production, use Alembic migrations instead.
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="E-Library API",
    description="REST API untuk katalog dan peminjaman perpustakaan elektronik.",
    version="1.0.0",
)

# Same-origin reverse proxy is expected. CORS origins can be configured if needed.
allowed_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "").split(",")
    if origin.strip()
]
if allowed_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )


def available_copies(db: Session, book_id: int, total: int) -> int:
    active = (
        db.scalar(
            select(func.count(models.Loan.id)).where(
                models.Loan.book_id == book_id,
                models.Loan.returned_at.is_(None),
            )
        )
        or 0
    )
    return max(total - active, 0)


def serialize_book(db: Session, book: models.Book) -> dict:
    data = schemas.BookRead.model_validate(book).model_dump()
    data["available_copies"] = available_copies(db, book.id, book.total_copies)
    return data


@app.get("/health", tags=["System"])
def health():
    return {"status": "healthy", "service": "e-library-api"}


@app.get("/api/books", response_model=list[schemas.BookRead], tags=["Books"])
def list_books(
    q: str | None = Query(default=None, description="Cari judul, penulis, ISBN"),
    category: str | None = None,
    db: Session = Depends(get_db),
):
    stmt = select(models.Book).order_by(models.Book.title.asc())
    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            models.Book.title.ilike(pattern)
            | models.Book.author.ilike(pattern)
            | models.Book.isbn.ilike(pattern)
        )
    if category:
        stmt = stmt.where(models.Book.category.ilike(category.strip()))
    books = db.scalars(stmt).all()
    return [serialize_book(db, book) for book in books]


@app.post(
    "/api/books",
    response_model=schemas.BookRead,
    status_code=status.HTTP_201_CREATED,
    tags=["Books"],
)
def create_book(payload: schemas.BookCreate, db: Session = Depends(get_db)):
    if payload.isbn:
        existing = db.scalar(
            select(models.Book).where(models.Book.isbn == payload.isbn)
        )
        if existing:
            raise HTTPException(status_code=409, detail="ISBN sudah terdaftar.")
    book = models.Book(**payload.model_dump())
    db.add(book)
    db.commit()
    db.refresh(book)
    return serialize_book(db, book)


@app.get("/api/books/{book_id}", response_model=schemas.BookRead, tags=["Books"])
def get_book(book_id: int, db: Session = Depends(get_db)):
    book = db.get(models.Book, book_id)
    if not book:
        raise HTTPException(status_code=404, detail="Buku tidak ditemukan.")
    return serialize_book(db, book)


@app.put("/api/books/{book_id}", response_model=schemas.BookRead, tags=["Books"])
def update_book(
    book_id: int, payload: schemas.BookUpdate, db: Session = Depends(get_db)
):
    book = db.get(models.Book, book_id)
    if not book:
        raise HTTPException(status_code=404, detail="Buku tidak ditemukan.")
    changes = payload.model_dump(exclude_unset=True)
    if "isbn" in changes and changes["isbn"]:
        duplicate = db.scalar(
            select(models.Book).where(
                models.Book.isbn == changes["isbn"],
                models.Book.id != book_id,
            )
        )
        if duplicate:
            raise HTTPException(
                status_code=409, detail="ISBN sudah digunakan buku lain."
            )
    if "total_copies" in changes:
        active = (
            db.scalar(
                select(func.count(models.Loan.id)).where(
                    models.Loan.book_id == book_id,
                    models.Loan.returned_at.is_(None),
                )
            )
            or 0
        )
        if changes["total_copies"] < active:
            raise HTTPException(
                status_code=400,
                detail=f"Jumlah eksemplar tidak boleh kurang dari {active} buku yang sedang dipinjam.",
            )
    for key, value in changes.items():
        setattr(book, key, value)
    db.commit()
    db.refresh(book)
    return serialize_book(db, book)


@app.delete(
    "/api/books/{book_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Books"]
)
def delete_book(book_id: int, db: Session = Depends(get_db)):
    book = db.get(models.Book, book_id)
    if not book:
        raise HTTPException(status_code=404, detail="Buku tidak ditemukan.")
    active = (
        db.scalar(
            select(func.count(models.Loan.id)).where(
                models.Loan.book_id == book_id,
                models.Loan.returned_at.is_(None),
            )
        )
        or 0
    )
    if active:
        raise HTTPException(
            status_code=409, detail="Buku masih memiliki peminjaman aktif."
        )
    db.delete(book)
    db.commit()
    return None


@app.get("/api/loans", response_model=list[schemas.LoanRead], tags=["Loans"])
def list_loans(
    active_only: bool = False,
    db: Session = Depends(get_db),
):
    stmt = select(models.Loan).order_by(models.Loan.borrowed_at.desc())
    if active_only:
        stmt = stmt.where(models.Loan.returned_at.is_(None))
    return db.scalars(stmt).all()


@app.post(
    "/api/loans",
    response_model=schemas.LoanRead,
    status_code=status.HTTP_201_CREATED,
    tags=["Loans"],
)
def borrow_book(payload: schemas.LoanCreate, db: Session = Depends(get_db)):
    book = db.get(models.Book, payload.book_id)
    if not book:
        raise HTTPException(status_code=404, detail="Buku tidak ditemukan.")
    if available_copies(db, book.id, book.total_copies) < 1:
        raise HTTPException(status_code=409, detail="Stok buku sedang habis.")
    loan = models.Loan(book_id=book.id, borrower_name=payload.borrower_name.strip())
    db.add(loan)
    db.commit()
    db.refresh(loan)
    return loan


@app.post(
    "/api/loans/{loan_id}/return", response_model=schemas.LoanRead, tags=["Loans"]
)
def return_book(loan_id: int, db: Session = Depends(get_db)):
    loan = db.get(models.Loan, loan_id)
    if not loan:
        raise HTTPException(status_code=404, detail="Data peminjaman tidak ditemukan.")
    if loan.returned_at is not None:
        raise HTTPException(status_code=409, detail="Buku ini sudah dikembalikan.")
    loan.returned_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(loan)
    return loan


@app.get("/api/stats", tags=["Statistics"])
def get_stats(db: Session = Depends(get_db)):
    total_titles = db.scalar(select(func.count(models.Book.id))) or 0
    total_copies = (
        db.scalar(select(func.coalesce(func.sum(models.Book.total_copies), 0))) or 0
    )
    active_loans = (
        db.scalar(
            select(func.count(models.Loan.id)).where(models.Loan.returned_at.is_(None))
        )
        or 0
    )
    return {
        "total_titles": total_titles,
        "total_copies": total_copies,
        "available_copies": total_copies - active_loans,
        "active_loans": active_loans,
    }
