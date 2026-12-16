import { randomUUID } from 'node:crypto';
import { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { AppError, BookDto, LoanView, User } from '../models/types.js';

export const LOAN_PERIOD_DAYS = 14;
export const MAX_ACTIVE_LOANS = 3;

const LOAN_SELECT = `
  SELECT l.id,
         l.book_id AS bookId,
         b.title AS bookTitle,
         b.author AS bookAuthor,
         l.user_id AS userId,
         u.name AS memberName,
         u.email AS memberEmail,
         l.borrowed_at AS borrowedAt,
         l.due_at AS dueAt,
         l.returned_at AS returnedAt
  FROM loans l
  JOIN books b ON b.id = l.book_id
  JOIN users u ON u.id = l.user_id
`;

type LoanRecord = Omit<LoanView, 'isOverdue'>;

export class LibraryService {
  constructor(private readonly db: DatabaseSync) {}

  listUsers(): User[] {
    return this.all<User>(
      'SELECT id, name, email, role FROM users ORDER BY role DESC, name ASC'
    );
  }

  getUserById(userId: string): User | undefined {
    return this.get<User>(
      'SELECT id, name, email, role FROM users WHERE id = ?',
      userId
    );
  }

  listBooks(query?: string): BookDto[] {
    const q = query?.trim() ?? '';
    const columns =
      'id, title, author, isbn, total_copies AS totalCopies, available_copies AS availableCopies';

    if (!q) {
      return this.all<BookDto>(`SELECT ${columns} FROM books ORDER BY title ASC`);
    }

    return this.all<BookDto>(
      `SELECT ${columns} FROM books
       WHERE lower(title) LIKE lower(?) OR lower(author) LIKE lower(?)
       ORDER BY title ASC`,
      `%${q}%`,
      `%${q}%`
    );
  }

  listMemberActiveLoans(userId: string): LoanView[] {
    return this.findLoans(
      'WHERE l.user_id = ? AND l.returned_at IS NULL ORDER BY l.due_at ASC',
      userId
    );
  }

  listAllActiveLoans(): LoanView[] {
    return this.findLoans('WHERE l.returned_at IS NULL ORDER BY l.due_at ASC');
  }

  borrowBook(user: User, bookId: string): LoanView {
    if (user.role !== 'member') {
      throw new AppError(403, 'Only members can borrow books.');
    }
    if (!bookId || typeof bookId !== 'string') {
      throw new AppError(400, 'bookId is required.');
    }

    return this.inTransaction(() => {
      const book = this.get<{ id: string }>(
        'SELECT id FROM books WHERE id = ?',
        bookId
      );
      if (!book) {
        throw new AppError(404, 'Book not found.');
      }

      const active = this.get<{ count: number }>(
        'SELECT COUNT(*) AS count FROM loans WHERE user_id = ? AND returned_at IS NULL',
        user.id
      );
      if ((active?.count ?? 0) >= MAX_ACTIVE_LOANS) {
        throw new AppError(
          409,
          `Borrowing limit reached: members can have at most ${MAX_ACTIVE_LOANS} active loans at once.`
        );
      }

      const updated = this.db
        .prepare(
          'UPDATE books SET available_copies = available_copies - 1 WHERE id = ? AND available_copies > 0'
        )
        .run(bookId);
      if (updated.changes === 0) {
        throw new AppError(409, 'Book is no longer available.');
      }

      const now = new Date();
      const due = new Date(now.getTime() + LOAN_PERIOD_DAYS * 86_400_000);
      const loanId = `loan-${randomUUID()}`;

      this.db
        .prepare(
          'INSERT INTO loans (id, book_id, user_id, borrowed_at, due_at, returned_at) VALUES (?, ?, ?, ?, ?, NULL)'
        )
        .run(loanId, bookId, user.id, now.toISOString(), due.toISOString());

      return this.findLoans('WHERE l.id = ?', loanId)[0];
    });
  }

  returnLoan(user: User, loanId: string): LoanView {
    return this.inTransaction(() => {
      const loan = this.get<{ id: string; book_id: string; user_id: string }>(
        'SELECT id, book_id, user_id FROM loans WHERE id = ?',
        loanId
      );
      if (!loan) {
        throw new AppError(404, 'Loan not found.');
      }
      if (user.role === 'member' && loan.user_id !== user.id) {
        throw new AppError(403, 'Members can only return their own loans.');
      }

      const updated = this.db
        .prepare(
          'UPDATE loans SET returned_at = ? WHERE id = ? AND returned_at IS NULL'
        )
        .run(new Date().toISOString(), loanId);
      if (updated.changes === 0) {
        throw new AppError(409, 'Loan has already been returned.');
      }

      this.db
        .prepare(
          'UPDATE books SET available_copies = available_copies + 1 WHERE id = ?'
        )
        .run(loan.book_id);

      return this.findLoans('WHERE l.id = ?', loanId)[0];
    });
  }

  private findLoans(clause: string, ...params: SQLInputValue[]): LoanView[] {
    const nowMs = Date.now();
    return this.all<LoanRecord>(`${LOAN_SELECT} ${clause}`, ...params).map(
      (row) => ({
        ...row,
        isOverdue:
          row.returnedAt === null && new Date(row.dueAt).getTime() < nowMs,
      })
    );
  }

  private inTransaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  private all<T>(sql: string, ...params: SQLInputValue[]): T[] {
    return this.db.prepare(sql).all(...params) as unknown as T[];
  }

  private get<T>(sql: string, ...params: SQLInputValue[]): T | undefined {
    return this.db.prepare(sql).get(...params) as unknown as T | undefined;
  }
}
