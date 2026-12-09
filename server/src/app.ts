import express, { type NextFunction, type Request, type Response } from 'express';
import { notFound, sendError } from './http';
import { attachmentsRouter } from './routes/attachments';
import { commentsRouter } from './routes/comments';
import { exportRouter } from './routes/export';
import { requestsRouter } from './routes/requests';
import { teamsRouter } from './routes/teams';
import { usersRouter } from './routes/users';

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api', usersRouter);
  app.use('/api', teamsRouter);
  app.use('/api', requestsRouter);
  app.use('/api', commentsRouter);
  app.use('/api', attachmentsRouter);
  app.use('/api', exportRouter);

  app.use((_req, _res, next) => next(notFound()));

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError) {
      res.status(400).json({ error: 'Invalid JSON body' });
      return;
    }
    sendError(res, err);
  });

  return app;
}

export const app = createApp();
