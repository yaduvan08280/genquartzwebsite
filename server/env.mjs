// Loads .env (if present) without overriding variables that are already set.
import { existsSync } from 'node:fs';
if (existsSync('.env')) process.loadEnvFile('.env');
