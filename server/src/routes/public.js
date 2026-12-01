import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { ah } from '../http.js';
import { query } from '../db/pool.js';
import { getContent } from '../content.js';

export const publicRouter = Router();

publicRouter.get('/health', ah(async (req, res) => {
  await query('SELECT 1');
  res.json({ ok: true });
}));

publicRouter.get('/content', ah(async (req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.json(await getContent({ onlyPublished: true }));
}));

const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Trop de messages envoyés. Réessayez plus tard ou écrivez directement par e-mail.' },
});

const contactSchema = z.object({
  name: z.string().trim().min(1, 'Votre nom est obligatoire').max(120),
  email: z.string().trim().email('E-mail invalide').max(200),
  subject: z.string().trim().max(200).default(''),
  message: z.string().trim().min(10, 'Message trop court').max(5000),
  website: z.string().optional(), // piège à robots : doit rester vide
});

publicRouter.post('/contact', contactLimiter, ah(async (req, res) => {
  const data = contactSchema.parse(req.body);
  if (data.website) return res.status(201).json({ ok: true }); // robot : on fait semblant
  await query('INSERT INTO messages (name, email, subject, body, ip) VALUES ($1, $2, $3, $4, $5)',
    [data.name, data.email, data.subject, data.message, req.ip || '']);
  res.status(201).json({ ok: true });
}));
