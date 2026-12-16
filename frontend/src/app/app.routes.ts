import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { CatalogueComponent } from './components/catalogue/catalogue.component';
import { LibrarianLoansComponent } from './components/librarian-loans/librarian-loans.component';
import { MyLoansComponent } from './components/my-loans/my-loans.component';
import { LibraryApiService, UserRole } from './services/library-api.service';

function roleGuard(requiredRole: UserRole): CanActivateFn {
  return () => {
    const api = inject(LibraryApiService);
    const router = inject(Router);
    const user = api.currentUser();

    if (!user || user.role === requiredRole) {
      return true;
    }

    return router.createUrlTree([
      user.role === 'librarian' ? '/librarian/loans' : '/catalogue',
    ]);
  };
}

export const routes: Routes = [
  {
    path: 'catalogue',
    component: CatalogueComponent,
    canActivate: [roleGuard('member')],
  },
  {
    path: 'my-loans',
    component: MyLoansComponent,
    canActivate: [roleGuard('member')],
  },
  {
    path: 'librarian/loans',
    component: LibrarianLoansComponent,
    canActivate: [roleGuard('librarian')],
  },
  {
    path: '**',
    redirectTo: 'catalogue',
  },
];
