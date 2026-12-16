import { Request, Router } from 'express';
import { LibraryService } from '../services/libraryService.js';
import { AppError, User, UserRole } from '../models/types.js';

function getCurrentUser(
  req: Request,
  service: LibraryService,
  requiredRole?: UserRole
): User {
  const userId = req.header('x-user-id');
  if (!userId) {
    throw new AppError(401, 'Missing X-User-Id header.');
  }

  const user = service.getUserById(userId);
  if (!user) {
    throw new AppError(401, 'Unknown user.');
  }

  if (requiredRole && user.role !== requiredRole) {
    throw new AppError(403, `This action requires the ${requiredRole} role.`);
  }

  return user;
}

export function createApiRouter(service: LibraryService): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  router.get('/users', (_req, res) => {
    res.json(service.listUsers());
  });

  router.get('/books', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    res.json(service.listBooks(q));
  });

  router.get('/loans/my', (req, res) => {
    const user = getCurrentUser(req, service, 'member');
    res.json(service.listMemberActiveLoans(user.id));
  });

  router.get('/loans', (req, res) => {
    getCurrentUser(req, service, 'librarian');
    res.json(service.listAllActiveLoans());
  });

  router.post('/loans', (req, res) => {
    const user = getCurrentUser(req, service, 'member');
    const loan = service.borrowBook(user, req.body?.bookId);
    res.status(201).json(loan);
  });

  router.post('/loans/:id/return', (req, res) => {
    const user = getCurrentUser(req, service);
    const loan = service.returnLoan(user, String(req.params.id));
    res.json(loan);
  });

  return router;
}
