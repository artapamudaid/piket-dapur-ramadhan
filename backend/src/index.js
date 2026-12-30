import { createApp } from './app.js';
import { createDatabase } from './database.js';

const port = Number(Bun.env.PORT ?? 3101);
const hostname = Bun.env.HOST ?? '127.0.0.1';

if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error('PORT harus berupa angka antara 1 dan 65535.');
}

const database = createDatabase();
const app = createApp(database);

console.log(`Piket Dapur API berjalan di http://${hostname}:${port}`);

export default {
  port,
  hostname,
  fetch: app.fetch,
};
