import {drizzle} from 'drizzle-orm/node-postgres';
import {Pool} from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      idleTimeoutMillis: 15000,
      connectionTimeoutMillis: 20000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    });

    global._postgresPool.on('error', (err: NodeJS.ErrnoException & {code?: string}) => {
      const msg = String(err?.message || '');
      const code = String(err?.code || '');
      const isExpectedIdleDisconnect =
        msg.includes('Connection terminated unexpectedly') ||
        msg.includes('Client has encountered a connection error') ||
        code === 'ECONNRESET' ||
        code === 'EPIPE' ||
        code === 'ETIMEDOUT' ||
        code === '57P01' ||
        code === '57P02' ||
        code === '57P03';
      if (isExpectedIdleDisconnect) {
        // pg.Pool automatically evicts terminated idle clients and reconnects on next query
        return;
      }
      console.warn('SQL pool client notice:', msg || code || 'unknown');
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, {schema});
