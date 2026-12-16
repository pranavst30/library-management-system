import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { LibraryApiService } from './services/library-api.service';
import { ToastService } from './services/toast.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FormsModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="topbar">
      <div class="container topbar-row">
        <div class="brand">
          <strong>Library Management System</strong>
          @if (api.currentUser(); as user) {
            <span class="role-tag">{{ user.role }}</span>
          }
        </div>

        <nav class="nav-links" aria-label="Main navigation">
          @if (api.isMember()) {
            <a routerLink="/catalogue" routerLinkActive="active">Catalogue</a>
            <a routerLink="/my-loans" routerLinkActive="active">My borrowed books</a>
          }
          @if (api.isLibrarian()) {
            <a routerLink="/librarian/loans" routerLinkActive="active">All active loans</a>
          }
        </nav>

        <label class="user-picker">
          <span>User:</span>
          <select
            [ngModel]="api.currentUser()?.id ?? ''"
            (ngModelChange)="onUserChange($event)"
          >
            @for (user of api.users(); track user.id) {
              <option [value]="user.id">{{ user.name }} ({{ user.role }})</option>
            }
          </select>
        </label>
      </div>
    </header>

    <main class="container main">
      @if (loadError()) {
        <div class="banner error" role="alert">{{ loadError() }}</div>
      } @else if (api.currentUser()) {
        <router-outlet />
      } @else {
        <p class="muted">Loading...</p>
      }
    </main>

    @if (toast.toasts().length > 0) {
      <div class="toast-stack" aria-live="polite">
        @for (item of toast.toasts(); track item.id) {
          <div class="toast" [class.toast-error]="item.type === 'error'">
            <span>{{ item.text }}</span>
            <button type="button" class="toast-close" (click)="toast.dismiss(item.id)">×</button>
          </div>
        }
      </div>
    }
  `,
})
export class AppComponent implements OnInit {
  readonly api = inject(LibraryApiService);
  readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  readonly loadError = signal<string | null>(null);

  ngOnInit(): void {
    this.api.loadUsers().subscribe({
      next: () => {
        const user = this.api.currentUser();
        if (user) {
          this.navigateForRole(user.role);
        }
      },
      error: () => {
        this.loadError.set(
          'Unable to connect to the backend API on port 8000.'
        );
      },
    });
  }

  onUserChange(userId: string): void {
    this.toast.clear();
    const user = this.api.selectUser(userId);
    if (user) {
      this.navigateForRole(user.role);
    }
  }

  private navigateForRole(role: 'member' | 'librarian'): void {
    if (role === 'librarian') {
      this.router.navigate(['/librarian/loans']);
    } else if (this.router.url.startsWith('/librarian') || this.router.url === '/') {
      this.router.navigate(['/catalogue']);
    }
  }
}
