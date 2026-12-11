// One SQL dialect (Postgres) everywhere:
//  - DATABASE_URL set  -> a real Postgres server (needed on Vercel; optional on your own box)
//  - otherwise         -> PGlite, an embedded Postgres that stores its files in ./data/pg
let ready;

export function db() {
  return (ready ??= init());
}

async function init() {
  let query;
  if (process.env.DATABASE_URL) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
    query = (sql, params) => pool.query(sql, params);
  } else {
    if (process.env.VERCEL) {
      throw Object.assign(new Error('DATABASE_URL is not set. Vercel has no permanent disk, so a Postgres database is required.'), { code: 'no_db' });
    }
    const { PGlite } = await import('@electric-sql/pglite');
    const { mkdirSync } = await import('node:fs');
    const dir = process.env.DATA_DIR || './data/pg';
    mkdirSync(dir, { recursive: true });
    const lite = new PGlite(dir);
    query = (sql, params) => lite.query(sql, params);
  }

  for (const sql of MIGRATIONS) await query(sql);
  return { query };
}

const MIGRATIONS = [
  `create table if not exists players (
     id serial primary key,
     name text not null,
     phone text not null unique,
     city text not null,
     lang text,
     token text not null unique,
     hits integer not null default 0,
     consent_at timestamptz not null default now(),
     created_at timestamptz not null default now(),
     last_sync_at timestamptz not null default now()
   )`,
  `create table if not exists coupons (
     id serial primary key,
     code text not null unique,
     player_id integer not null unique references players(id),
     issued_at timestamptz not null default now(),
     expires_at timestamptz not null,
     redeemed_at timestamptz,
     redeem_note text
   )`,
  `create table if not exists enquiries (
     id serial primary key,
     name text not null,
     phone text not null,
     city text not null,
     slab text,
     message text,
     lang text,
     status text not null default 'new',
     created_at timestamptz not null default now()
   )`,
];
