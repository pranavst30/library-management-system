import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { User } from '../models/types.js';
import { createDatabase } from './database.js';

export const SEED_USERS: User[] = [
  {
    id: 'user-librarian-1',
    name: 'Morgan Holloway',
    email: 'morgan.holloway@example.com',
    role: 'librarian',
  },
  {
    id: 'user-member-1',
    name: 'Alice Vance',
    email: 'alice.vance@example.com',
    role: 'member',
  },
  {
    id: 'user-member-2',
    name: 'Bruno Reyes',
    email: 'bruno.reyes@example.com',
    role: 'member',
  },
  {
    id: 'user-member-3',
    name: 'Clara Okafor',
    email: 'clara.okafor@example.com',
    role: 'member',
  },
];

export const SEED_BOOKS = [
  {
    id: 'book-1',
    title: 'The Pragmatic Programmer',
    author: 'David Thomas & Andrew Hunt',
    isbn: '978-0135957059',
    total_copies: 3,
  },
  {
    id: 'book-2',
    title: 'Designing Data-Intensive Applications',
    author: 'Martin Kleppmann',
    isbn: '978-1449373320',
    total_copies: 2,
  },
  {
    id: 'book-3',
    title: 'Clean Architecture',
    author: 'Robert C. Martin',
    isbn: '978-0134494166',
    total_copies: 1,
  },
  {
    id: 'book-4',
    title: 'A Philosophy of Software Design',
    author: 'John Ousterhout',
    isbn: '978-1732102217',
    total_copies: 2,
  },
  {
    id: 'book-5',
    title: 'The Left Hand of Darkness',
    author: 'Ursula K. Le Guin',
    isbn: '978-0441478125',
    total_copies: 4,
  },
  {
    id: 'book-6',
    title: 'Piranesi',
    author: 'Susanna Clarke',
    isbn: '978-1635575637',
    total_copies: 1,
  },
  {
    id: 'book-7',
    title: 'Project Hail Mary',
    author: 'Andy Weir',
    isbn: '978-0593135204',
    total_copies: 3,
  },
  {
    id: 'book-8',
    title: 'Station Eleven',
    author: 'Emily St. John Mandel',
    isbn: '978-0804172448',
    total_copies: 2,
  },
  {
    id: 'book-9',
    title: 'The Dispossessed',
    author: 'Ursula K. Le Guin',
    isbn: '978-0061054884',
    total_copies: 1,
  },
  {
    id: 'book-10',
    title: 'Refactoring',
    author: 'Martin Fowler',
    isbn: '978-0134757599',
    total_copies: 2,
  },
  {
    id: 'book-11',
    title: 'The Lathe of Heaven',
    author: 'Ursula K. Le Guin',
    isbn: '978-1416556961',
    total_copies: 1,
  },
  {
    id: 'book-12',
    title: 'Klara and the Sun',
    author: 'Kazuo Ishiguro',
    isbn: '978-0593318171',
    total_copies: 3,
  },
];

function daysFromNow(days: number): string {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return date.toISOString();
}

export function seedDatabase(
  db: DatabaseSync,
  options: { reset?: boolean } = {}
): void {
  const { reset = false } = options;

  db.exec('BEGIN IMMEDIATE');
  try {
    if (reset) {
      db.exec('DELETE FROM loans; DELETE FROM books; DELETE FROM users;');
    } else {
      const existingUsers = db
        .prepare('SELECT COUNT(*) AS count FROM users')
        .get() as { count: number };
      if (existingUsers.count > 0) {
        db.exec('ROLLBACK');
        return;
      }
    }

    const insertUser = db.prepare(
      'INSERT INTO users (id, name, email, role) VALUES (?, ?, ?, ?)'
    );
    for (const user of SEED_USERS) {
      insertUser.run(user.id, user.name, user.email, user.role);
    }

    const seedLoans = [
      {
        id: 'loan-seed-1',
        book_id: 'book-2',
        user_id: 'user-member-1',
        borrowed_at: daysFromNow(-20),
        due_at: daysFromNow(-6),
        returned_at: null,
      },
      {
        id: 'loan-seed-2',
        book_id: 'book-5',
        user_id: 'user-member-1',
        borrowed_at: daysFromNow(-3),
        due_at: daysFromNow(11),
        returned_at: null,
      },
      {
        id: 'loan-seed-3',
        book_id: 'book-7',
        user_id: 'user-member-2',
        borrowed_at: daysFromNow(-18),
        due_at: daysFromNow(-4),
        returned_at: null,
      },
      {
        id: 'loan-seed-4',
        book_id: 'book-1',
        user_id: 'user-member-3',
        borrowed_at: daysFromNow(-25),
        due_at: daysFromNow(-11),
        returned_at: daysFromNow(-13),
      },
    ];

    const activeLoanCounts = new Map<string, number>();
    for (const loan of seedLoans) {
      if (loan.returned_at === null) {
        activeLoanCounts.set(
          loan.book_id,
          (activeLoanCounts.get(loan.book_id) ?? 0) + 1
        );
      }
    }

    const insertBook = db.prepare(
      'INSERT INTO books (id, title, author, isbn, total_copies, available_copies) VALUES (?, ?, ?, ?, ?, ?)'
    );
    for (const book of SEED_BOOKS) {
      const activeCount = activeLoanCounts.get(book.id) ?? 0;
      insertBook.run(
        book.id,
        book.title,
        book.author,
        book.isbn,
        book.total_copies,
        book.total_copies - activeCount
      );
    }

    const insertLoan = db.prepare(
      'INSERT INTO loans (id, book_id, user_id, borrowed_at, due_at, returned_at) VALUES (?, ?, ?, ?, ?, ?)'
    );
    for (const loan of seedLoans) {
      insertLoan.run(
        loan.id,
        loan.book_id,
        loan.user_id,
        loan.borrowed_at,
        loan.due_at,
        loan.returned_at
      );
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

const isCliEntry =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isCliEntry) {
  const db = createDatabase();
  seedDatabase(db, { reset: true });
  db.close();
  console.log('Database seeded successfully.');
}
