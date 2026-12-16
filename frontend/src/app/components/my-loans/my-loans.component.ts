import { DatePipe } from '@angular/common';
import { Component, effect, inject, signal } from '@angular/core';
import { LibraryApiService, LoanView } from '../../services/library-api.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-my-loans',
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="page-head">
      <div>
        <h2>My borrowed books</h2>
        <p class="muted">Active loans and their due dates.</p>
      </div>
      <span class="pill" [class.pill-warn]="loans().length >= 3">
        Active loans: {{ loans().length }} / 3
      </span>
    </div>

    @if (loading()) {
      <p class="muted">Loading your active loans...</p>
    } @else if (loans().length === 0) {
      <p class="muted">You have no active loans.</p>
    } @else {
      <table>
        <thead>
          <tr>
            <th>Book</th>
            <th>Author</th>
            <th>Due Date</th>
            <th>Status</th>
            <th class="right">Action</th>
          </tr>
        </thead>
        <tbody>
          @for (loan of loans(); track loan.id) {
            <tr [class.overdue-row]="loan.isOverdue">
              <td><strong>{{ loan.bookTitle }}</strong></td>
              <td>{{ loan.bookAuthor }}</td>
              <td>{{ loan.dueAt | date: 'mediumDate' }}</td>
              <td>
                @if (loan.isOverdue) {
                  <span class="badge-overdue">OVERDUE</span>
                } @else {
                  <span class="badge-ok">Active</span>
                }
              </td>
              <td class="right">
                <button
                  type="button"
                  [disabled]="returningId() === loan.id"
                  (click)="returnBook(loan)"
                >
                  {{ returningId() === loan.id ? 'Returning...' : 'Return' }}
                </button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    }
  `,
})
export class MyLoansComponent {
  private readonly api = inject(LibraryApiService);
  private readonly toast = inject(ToastService);

  readonly loans = signal<LoanView[]>([]);
  readonly loading = signal(true);
  readonly returningId = signal<string | null>(null);

  constructor() {
    effect(() => {
      if (this.api.currentUser()?.role === 'member') {
        this.loadLoans(true);
      }
    });
  }

  loadLoans(showLoader = false): void {
    if (showLoader) {
      this.loading.set(true);
    }
    this.api.getMyLoans().subscribe({
      next: (loans) => {
        this.loans.set(loans);
        this.loading.set(false);
      },
      error: (err) => {
        this.toast.showError(err?.error?.error ?? 'Failed to load loans.');
        this.loading.set(false);
      },
    });
  }

  returnBook(loan: LoanView): void {
    this.returningId.set(loan.id);
    this.api.returnLoan(loan.id).subscribe({
      next: () => {
        this.returningId.set(null);
        this.toast.showSuccess(`Returned "${loan.bookTitle}".`);
        this.loadLoans(false);
      },
      error: (err) => {
        this.returningId.set(null);
        this.toast.showError(err?.error?.error ?? 'Could not return book.');
      },
    });
  }
}
