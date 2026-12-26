import path from 'node:path';
import { openDb } from './db.js';
import { seed } from './seed.js';

const root = path.resolve(import.meta.dirname, '../..');
const db = openDb(process.env.DB_FILE ?? path.join(root, 'runshop.db'));
seed(db, path.join(root, 'data'));

console.log(db.prepare('SELECT count(*) AS n FROM bets').get());
