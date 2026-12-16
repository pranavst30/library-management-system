import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Book, LibraryApiService } from '../../services/library-api.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-catalogue',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="page-head">
      <div>
        <h2>Catalogue</h2>
        <p class="muted">Search by title or author. Members can have up to 3 active loans (14-day loan period).</p>
      </div>
      <span class="pill" [class.pill-warn]="activeLoans() >= 3">
        Active loans: {{ activeLoans() }} / 3
      </span>
    </div>

    <div class="search-row">
      <input
        type="search"
        [(ngModel)]="searchQuery"
        (ngModelChange)="searchBooks()"
        placeholder="Search by title or author..."
        aria-label="Search books by title or author"
      />
      @if (activeLoans() >= 3) {
        <span class="limit-note" role="status">
          Borrowing limit reached (3 / 3). Return a book to borrow another.
        </span>
      }
    </div>

    @if (loading()) {
      <p class="muted">Loading catalogue...</p>
    } @else if (books().length === 0) {
      <p class="muted">No books match your search.</p>
    } @else {
      <table>
        <thead>
          <tr>
            <th>Title</th>
            <th>Author</th>
            <th>Available</th>
            <th class="right">Action</th>
          </tr>
        </thead>
        <tbody>
          @for (book of books(); track book.id) {
            <tr>
              <td><strong>{{ book.title }}</strong></td>
              <td>{{ book.author }}</td>
              <td>{{ book.availableCopies }} / {{ book.totalCopies }}</td>
              <td class="right">
                <button
                  type="button"
                  [disabled]="
                    borrowingId() === book.id ||
                    book.availableCopies === 0 ||
                    activeLoans() >= 3
                  "
                  (click)="borrow(book)"
                >
                  @if (borrowingId() === book.id) {
                    Borrowing...
                  } @else if (book.availableCopies === 0) {
                    Unavailable
                  } @else if (activeLoans() >= 3) {
                    Limit reached
                  } @else {
                    Borrow
                  }
                </button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    }
  `,
})
export class CatalogueComponent {
  private readonly api = inject(LibraryApiService);
  private readonly toast = inject(ToastService);

  readonly books = signal<Book[]>([]);
  readonly activeLoans = signal(0);
  readonly loading = signal(true);
  readonly borrowingId = signal<string | null>(null);
  searchQuery = '';

  constructor() {
    effect(() => {
      if (this.api.currentUser()?.role === 'member') {
        this.loadData(true);
      }
    });
  }

  searchBooks(): void {
    this.api.getBooks(this.searchQuery).subscribe({
      next: (books) => this.books.set(books),
      error: () => this.toast.showError('Failed to search books.'),
    });
  }

  loadData(showLoader = false): void {
    if (showLoader) {
      this.loading.set(true);
    }
    this.api.getBooks(this.searchQuery).subscribe({
      next: (books) => {
        this.books.set(books);
        this.loading.set(false);
      },
      error: () => {
        this.toast.showError('Failed to load catalogue.');
        this.loading.set(false);
      },
    });

    this.api.getMyLoans().subscribe({
      next: (loans) => this.activeLoans.set(loans.length),
      error: () => this.activeLoans.set(0),
    });
  }

  borrow(book: Book): void {
    this.borrowingId.set(book.id);
    this.api.borrowBook(book.id).subscribe({
      next: (loan) => {
        this.borrowingId.set(null);
        const due = new Date(loan.dueAt).toLocaleDateString();
        this.toast.showSuccess(`Borrowed "${loan.bookTitle}". Due ${due}.`);
        this.loadData(false);
      },
      error: (err) => {
        this.borrowingId.set(null);
        this.toast.showError(err?.error?.error ?? 'Could not borrow book.');
        this.loadData(false);
      },
    });
  }
}
