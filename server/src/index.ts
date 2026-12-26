import path from 'node:path';
import { buildApp } from './app.js';
import { openDb } from './db.js';
import { seed } from './seed.js';

const root = path.resolve(import.meta.dirname, '../..');
const db = openDb(process.env.DB_FILE ?? path.join(root, 'runshop.db'));
seed(db, path.join(root, 'data'));

const app = buildApp(db, { staticDir: path.join(root, 'web/dist') });
await app.listen({ port: Number(process.env.PORT ?? 3001), host: '0.0.0.0' });
