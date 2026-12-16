import { createApp } from './app.js';
import { createDatabase } from './db/database.js';
import { seedDatabase } from './db/seed.js';

const PORT = Number(process.env.PORT ?? 8000);

const db = createDatabase();
seedDatabase(db, { reset: false });

const app = createApp(db);

app.listen(PORT, () => {
  console.log(`Library Management API listening on http://localhost:${PORT}`);
});
