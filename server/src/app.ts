import { existsSync } from 'node:fs';
import path from 'node:path';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import { z } from 'zod';
import type { DB } from './db.js';
import { createRepo } from './repo.js';
import { NotFoundError, ResultError, createResolution, fixtureLabel } from './resolution.js';
import { sportName } from './settlement/markets.js';

const idParams = z.object({ id: z.coerce.number().int() });
const resultBody = z.object({ result: z.record(z.string(), z.union([z.number(), z.string()])) });
const betsQuery = z.object({
  status: z.enum(['open', 'won', 'lost']).optional(),
  traderId: z.string().optional(),
  fixtureId: z.coerce.number().int().optional(),
});

export function buildApp(db: DB, opts: { staticDir?: string } = {}) {
  const app = Fastify({ logger: process.env.NODE_ENV !== 'test' });
  const repo = createRepo(db);
  const resolution = createResolution(db, repo);

  app.register(cors);

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof NotFoundError) return reply.code(404).send({ message: err.message });
    if (err instanceof ResultError) return reply.code(400).send({ message: err.message, ...err.details });
    if (err instanceof z.ZodError) return reply.code(400).send({ message: 'bad request', issues: err.issues });
    app.log.error(err);
    return reply.code(500).send({ message: 'something went wrong' });
  });

  app.get('/api/fixtures', async () =>
    repo.fixtures().map((f) => ({
      id: f.id,
      label: fixtureLabel(f),
      kind: f.kind,
      sport: sportName(f.sport_id),
      startsAt: f.starts_at,
      bets: f.bets,
      openBets: f.open_bets,
      staked: f.staked,
      pnl: f.pnl,
      resolvedAt: f.resolved_at,
    })),
  );

  app.get('/api/fixtures/:id', async (req) => resolution.detail(idParams.parse(req.params).id));

  app.post('/api/fixtures/:id/preview', async (req) => {
    const { id } = idParams.parse(req.params);
    const { settled, ...preview } = resolution.preview(id, resultBody.parse(req.body).result);
    return preview;
  });

  app.put('/api/fixtures/:id/result', async (req) =>
    resolution.resolve(idParams.parse(req.params).id, resultBody.parse(req.body).result),
  );

  app.delete('/api/fixtures/:id/result', async (req) => resolution.reopen(idParams.parse(req.params).id));

  app.get('/api/bets', async (req) => repo.bets(betsQuery.parse(req.query)));

  app.get('/api/traders', async () => repo.traders());

  app.get('/api/pnl', async () => {
    const traders = new Map(
      repo.traders().map((t) => [
        t.id,
        { id: t.id, name: t.name, bets: 0, won: 0, staked: 0, pnl: 0, series: [] as { at: string; pnl: number }[] },
      ]),
    );
    for (const bet of repo.settledBetsByTrader()) {
      const t = traders.get(bet.trader_id);
      if (!t) continue;
      t.bets++;
      if (bet.status === 'won') t.won++;
      t.staked += bet.stake;
      t.pnl = Math.round((t.pnl + bet.pnl) * 100) / 100;
      t.series.push({ at: bet.placed_at, pnl: t.pnl });
    }
    return [...traders.values()];
  });

  if (opts.staticDir && existsSync(opts.staticDir)) {
    app.register(fastifyStatic, { root: path.resolve(opts.staticDir) });
    app.setNotFoundHandler((req, reply) =>
      req.url.startsWith('/api') ? reply.code(404).send({ message: 'not found' }) : reply.sendFile('index.html'),
    );
  }

  return app;
}
