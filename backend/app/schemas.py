from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class BookBase(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    author: str = Field(min_length=1, max_length=160)
    isbn: str | None = Field(default=None, max_length=30)
    category: str = Field(default="Umum", max_length=100)
    publisher: str | None = Field(default=None, max_length=160)
    publication_year: int | None = Field(default=None, ge=0, le=2200)
    description: str | None = None
    total_copies: int = Field(default=1, ge=1)


class BookCreate(BookBase):
    pass


class BookUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    author: str | None = Field(default=None, min_length=1, max_length=160)
    isbn: str | None = Field(default=None, max_length=30)
    category: str | None = Field(default=None, max_length=100)
    publisher: str | None = Field(default=None, max_length=160)
    publication_year: int | None = Field(default=None, ge=0, le=2200)
    description: str | None = None
    total_copies: int | None = Field(default=None, ge=1)


class BookRead(BookBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    available_copies: int = 0
    created_at: datetime


class LoanCreate(BaseModel):
    book_id: int
    borrower_name: str = Field(min_length=1, max_length=160)


class LoanRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    book_id: int
    borrower_name: str
    borrowed_at: datetime
    returned_at: datetime | None
