import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';

export type UserRole = 'member' | 'librarian';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface Book {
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

@Injectable({ providedIn: 'root' })
export class LibraryApiService {
  private readonly http = inject(HttpClient);

  readonly users = signal<User[]>([]);
  readonly currentUser = signal<User | null>(null);
  readonly isMember = computed(() => this.currentUser()?.role === 'member');
  readonly isLibrarian = computed(
    () => this.currentUser()?.role === 'librarian'
  );

  loadUsers(): Observable<User[]> {
    return this.http.get<User[]>('/api/users').pipe(
      tap((users) => {
        this.users.set(users);
        if (!this.currentUser() && users.length > 0) {
          this.currentUser.set(
            users.find((u) => u.role === 'member') ?? users[0]
          );
        }
      })
    );
  }

  selectUser(userId: string): User | null {
    const user = this.users().find((u) => u.id === userId) ?? null;
    this.currentUser.set(user);
    return user;
  }

  getBooks(query?: string): Observable<Book[]> {
    const q = query?.trim();
    const params = q ? new HttpParams().set('q', q) : undefined;
    return this.http.get<Book[]>('/api/books', { params });
  }

  getMyLoans(): Observable<LoanView[]> {
    return this.http.get<LoanView[]>('/api/loans/my', {
      headers: this.headers(),
    });
  }

  getAllActiveLoans(): Observable<LoanView[]> {
    return this.http.get<LoanView[]>('/api/loans', {
      headers: this.headers(),
    });
  }

  borrowBook(bookId: string): Observable<LoanView> {
    return this.http.post<LoanView>(
      '/api/loans',
      { bookId },
      { headers: this.headers() }
    );
  }

  returnLoan(loanId: string): Observable<LoanView> {
    return this.http.post<LoanView>(
      `/api/loans/${loanId}/return`,
      {},
      { headers: this.headers() }
    );
  }

  private headers(): HttpHeaders {
    return new HttpHeaders({ 'X-User-Id': this.currentUser()?.id ?? '' });
  }
}
