const express = require('express');
const { Pool } = require('pg');
const Redis = require('ioredis');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const app = express();
app.use(express.json());
app.use(cors());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://avakal:avakal@localhost:5432/todo_avakal?sslmode=disable',
});

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
redis.on('error', err => console.warn('Redis error (non-fatal):', err.message));

const CACHE_KEY = 'todos:all';
const CACHE_TTL = 60;

async function migrate() {
  const sql = fs.readFileSync(path.join(__dirname, 'migrations', '001_create_todos.sql'), 'utf8');
  await pool.query(sql);
  console.log('migrations applied');
}

// GET /api/todos
app.get('/api/todos', async (req, res) => {
  try {
    const cached = await redis.get(CACHE_KEY);
    if (cached) return res.json(JSON.parse(cached));

    const { rows } = await pool.query('SELECT * FROM todos ORDER BY created_at DESC');
    await redis.setex(CACHE_KEY, CACHE_TTL, JSON.stringify(rows));
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'internal server error' });
  }
});

// POST /api/todos
app.post('/api/todos', async (req, res) => {
  const { title } = req.body;
  if (!title?.trim()) return res.status(400).json({ error: 'title is required' });
  try {
    const { rows } = await pool.query(
      'INSERT INTO todos (title) VALUES ($1) RETURNING *',
      [title.trim()]
    );
    await redis.del(CACHE_KEY);
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'internal server error' });
  }
});

// PUT /api/todos/:id
app.put('/api/todos/:id', async (req, res) => {
  const { id } = req.params;
  const { title, completed } = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE todos
       SET title      = COALESCE($1, title),
           completed  = COALESCE($2, completed),
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [title ?? null, completed ?? null, id]
    );
    if (!rows.length) return res.status(404).json({ error: 'not found' });
    await redis.del(CACHE_KEY);
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'internal server error' });
  }
});

// DELETE /api/todos/:id
app.delete('/api/todos/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const { rowCount } = await pool.query('DELETE FROM todos WHERE id = $1', [id]);
    if (!rowCount) return res.status(404).json({ error: 'not found' });
    await redis.del(CACHE_KEY);
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'internal server error' });
  }
});

// Serve React app for all non-API routes
app.use(express.static(path.join(__dirname, 'public')));
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 4000;

migrate()
  .then(() => app.listen(PORT, () => console.log(`todo-avakal → http://localhost:${PORT}`)))
  .catch(err => { console.error('startup failed:', err); process.exit(1); });
