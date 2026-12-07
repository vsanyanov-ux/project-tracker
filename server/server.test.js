import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createAppServer } from './index.js';
import { DatabaseSync } from 'node:sqlite';

function createTestDb() {
  const tmpFile = path.join(os.tmpdir(), `tracker-test-${Date.now()}-${Math.random().toString(16).slice(2)}.db`);
  const db = new DatabaseSync(tmpFile);
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'backlog',
      priority TEXT NOT NULL DEFAULT 'medium',
      category TEXT NOT NULL DEFAULT '',
      client TEXT NOT NULL DEFAULT '',
      deadline TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      data TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS clients (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'lead',
      updated_at TEXT NOT NULL,
      data TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS deals (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      client_id TEXT NOT NULL DEFAULT '',
      stage TEXT NOT NULL DEFAULT 'new',
      updated_at TEXT NOT NULL,
      data TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  return { db, cleanup: () => fs.rmSync(tmpFile, { force: true }) };
}

test('API auth, CRUD, tasks, and sync flow', async () => {
  const { db, cleanup } = createTestDb();
  const token = 'secret-test-token';
  const server = createAppServer({ db, apiToken: token });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Health is public
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);

    // 2. Protected endpoint rejects missing/wrong token
    const unauthRes = await fetch(`${baseUrl}/api/projects`);
    assert.equal(unauthRes.status, 401);

    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    };

    // 3. Create project
    const createRes = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        title: 'Презентация проекта ИИ-консалтинга',
        status: 'in_progress',
        priority: 'high'
      })
    });
    assert.equal(createRes.status, 201);
    const { project } = await createRes.json();
    assert.equal(project.title, 'Презентация проекта ИИ-консалтинга');

    // 4. Add task & toggle it
    const taskRes = await fetch(`${baseUrl}/api/projects/${project.id}/tasks`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ title: 'Собрать структуру слайдов' })
    });
    assert.equal(taskRes.status, 201);
    const { task } = await taskRes.json();
    assert.equal(task.completed, false);

    const toggleRes = await fetch(`${baseUrl}/api/projects/${project.id}/tasks/${task.id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ completed: true })
    });
    assert.equal(toggleRes.status, 200);
    const toggled = await toggleRes.json();
    assert.equal(toggled.task.completed, true);

    // 5. Sync GET returns stored project
    const syncRes = await fetch(`${baseUrl}/api/sync`, { headers });
    assert.equal(syncRes.status, 200);
    const syncData = await syncRes.json();
    assert.equal(syncData.projects.length, 1);
    assert.equal(syncData.projects[0].tasks[0].completed, true);
  } finally {
    server.close();
    db.close();
    cleanup();
  }
});
