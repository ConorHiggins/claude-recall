import express from 'express';
import cors from 'cors';
import { existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { sessionsRouter } from './routes/sessions.js';
import { hooksRouter } from './routes/hooks.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const UI_DIST = join(__dirname, '../../../ui/dist');
const PORT = 3842;

export function startServer(db) {
  const app = express();

  const hasBuiltUi = existsSync(UI_DIST);

  // Allow Vite dev server origin only when no built UI is present
  if (!hasBuiltUi) {
    app.use(cors({ origin: ['http://localhost:5173', 'http://claude-recall.localhost:5173'] }));
  }

  app.use(express.json());

  app.get('/health', (_, res) => res.json({
    status: 'ok',
    port: PORT,
    summaryEnabled: !!process.env.ANTHROPIC_API_KEY,
  }));
  app.use('/api/sessions', sessionsRouter(db));
  app.use('/api/hooks', hooksRouter(db));

  // Serve built UI when available (production / launchd mode)
  if (hasBuiltUi) {
    app.use(express.static(UI_DIST));
    app.get('*', (_, res) => res.sendFile(join(UI_DIST, 'index.html')));
  }

  app.listen(PORT, () => {
    console.log(`[server] Claude Recall running at http://claude-recall.localhost (port ${PORT})`);
    if (hasBuiltUi) {
      console.log('[server] Serving built UI');
    } else {
      console.log('[server] No built UI found — expecting Vite dev server on :5173');
    }
  });
}
