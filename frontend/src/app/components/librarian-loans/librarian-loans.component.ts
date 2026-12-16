import { DatePipe } from '@angular/common';
import { Component, effect, inject, signal } from '@angular/core';
import { LibraryApiService, LoanView } from '../../services/library-api.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-librarian-loans',
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="page-head">
      <div>
        <h2>All active loans</h2>
        <p class="muted">Every active loan across all members, with due dates and overdue markers.</p>
      </div>
      <span class="pill">Active loans: {{ loans().length }}</span>
    </div>

    @if (loading()) {
      <p class="muted">Loading active loans...</p>
    } @else if (loans().length === 0) {
      <p class="muted">No active loans.</p>
    } @else {
      <table>
        <thead>
          <tr>
            <th>Member</th>
            <th>Book</th>
            <th>Due Date</th>
            <th>Status</th>
            <th class="right">Action</th>
          </tr>
        </thead>
        <tbody>
          @for (loan of loans(); track loan.id) {
            <tr [class.overdue-row]="loan.isOverdue">
              <td>
                <strong>{{ loan.memberName }}</strong>
                <div class="muted small">{{ loan.memberEmail }}</div>
              </td>
              <td>
                <strong>{{ loan.bookTitle }}</strong>
                <div class="muted small">{{ loan.bookAuthor }}</div>
              </td>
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
                  (click)="markReturned(loan)"
                >
                  {{ returningId() === loan.id ? 'Returning...' : 'Mark Returned' }}
                </button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    }
  `,
})
export class LibrarianLoansComponent {
  private readonly api = inject(LibraryApiService);
  private readonly toast = inject(ToastService);

  readonly loans = signal<LoanView[]>([]);
  readonly loading = signal(true);
  readonly returningId = signal<string | null>(null);

  constructor() {
    effect(() => {
      if (this.api.currentUser()?.role === 'librarian') {
        this.loadLoans(true);
      }
    });
  }

  loadLoans(showLoader = false): void {
    if (showLoader) {
      this.loading.set(true);
    }
    this.api.getAllActiveLoans().subscribe({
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

  markReturned(loan: LoanView): void {
    this.returningId.set(loan.id);
    this.api.returnLoan(loan.id).subscribe({
      next: () => {
        this.returningId.set(null);
        this.toast.showSuccess(
          `Marked "${loan.bookTitle}" (${loan.memberName}) as returned.`
        );
        this.loadLoans(false);
      },
      error: (err) => {
        this.returningId.set(null);
        this.toast.showError(err?.error?.error ?? 'Could not mark returned.');
      },
    });
  }
}
