import express from 'express';
import cors from 'cors';
import { config } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { UPLOADS_ROOT } from './services/uploadService.js';
import authRoutes from './routes/auth.js';
import collegeRoutes from './routes/colleges.js';
import sportRoutes from './routes/sports.js';
import teamRoutes from './routes/teams.js';
import matchRoutes from './routes/matches.js';
import standingRoutes from './routes/standings.js';
import venueRoutes from './routes/venues.js';
import announcementRoutes from './routes/announcements.js';
import tryoutRoutes from './routes/tryouts.js';
import highlightRoutes from './routes/highlights.js';

const app = express();

app.use(cors({ origin: config.clientUrl, credentials: true }));
app.use(express.json());
app.use(
  '/api/uploads',
  express.static(UPLOADS_ROOT, {
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  })
);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'wmsu-palaro-api' });
});

app.use('/api/auth', authRoutes);
app.use('/api/colleges', collegeRoutes);
app.use('/api/sports', sportRoutes);
app.use('/api/teams', teamRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/standings', standingRoutes);
app.use('/api/venues', venueRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/tryouts', tryoutRoutes);
app.use('/api/highlights', highlightRoutes);

app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`WMSU Palaro API listening on http://localhost:${config.port}`);
});
