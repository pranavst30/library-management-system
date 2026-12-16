export type UserRole = 'member' | 'librarian';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface BookDto {
  id: string;
  title: string;
  author: string;
  isbn: string;
  totalCopies: number;
  availableCopies: number;
}

export interface LoanView {
  id: string;
  bookId: string;
  bookTitle: string;
  bookAuthor: string;
  userId: string;
  memberName: string;
  memberEmail: string;
  borrowedAt: string;
  dueAt: string;
  returnedAt: string | null;
  isOverdue: boolean;
}

export class AppError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'AppError';
  }
}
