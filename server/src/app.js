import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import { publicRouter } from './routes/public.js';
import { authRouter } from './routes/auth.js';
import { adminRouter } from './routes/admin.js';
import { errorHandler } from './http.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Derrière nginx : req.ip et req.secure viennent des en-têtes X-Forwarded-*
  app.set('trust proxy', 1);

  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'same-origin' } }));
  app.use(cookieParser());
  app.use(express.json({ limit: '5mb' }));

  app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.use('/api', publicRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Introuvable' }));

  // Fichiers de la médiathèque (servis par l'API, nginx les met en cache)
  app.use('/uploads', express.static(config.uploadsDir, {
    immutable: true, maxAge: '365d', index: false, dotfiles: 'deny',
    setHeaders: res => res.set('Content-Security-Policy', "default-src 'none'"),
  }));

  app.use(errorHandler);
  return app;
}
