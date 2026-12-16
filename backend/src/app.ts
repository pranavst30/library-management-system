import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { createApiRouter } from './routes/api.js';
import { LibraryService } from './services/libraryService.js';
import { AppError } from './models/types.js';

export function createApp(db: DatabaseSync) {
  const app = express();
  const service = new LibraryService(db);

  app.use(cors());
  app.use(express.json());

  app.use('/api', createApiRouter(service));

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    console.error('Unhandled error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
