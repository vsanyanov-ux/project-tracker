import http from 'node:http';
import crypto from 'node:crypto';
import { initDatabase } from './db.js';

const PORT = Number(process.env.PORT || 3001);
const API_TOKEN = (process.env.API_TOKEN || '').trim();

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS'
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > 10 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf-8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function verifyToken(req, expectedToken) {
  if (!expectedToken) return true;
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return false;
  const provided = auth.slice(7).trim();
  const a = Buffer.from(provided, 'utf-8');
  const b = Buffer.from(expectedToken, 'utf-8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function parseRowData(rows) {
  return rows.map((r) => JSON.parse(r.data));
}

function upsertProject(db, project) {
  const now = new Date().toISOString();
  const full = {
    ...project,
    id: project.id || `proj-${crypto.randomUUID().slice(0, 8)}`,
    createdAt: project.createdAt || now,
    updatedAt: project.updatedAt || now,
    tasks: Array.isArray(project.tasks) ? project.tasks : [],
    milestones: Array.isArray(project.milestones) ? project.milestones : [],
    payments: Array.isArray(project.payments) ? project.payments : [],
    links: Array.isArray(project.links) ? project.links : [],
    notes: project.notes ?? '',
    description: project.description ?? '',
    client: project.client ?? '',
    category: project.category ?? 'Веб-сервис',
    status: project.status ?? 'backlog',
    priority: project.priority ?? 'medium',
    startDate: project.startDate ?? now.slice(0, 10),
    deadline: project.deadline ?? now.slice(0, 10),
    totalBudget: Number(project.totalBudget ?? 0),
    currency: project.currency ?? '₽',
    colorTheme: project.colorTheme ?? 'indigo'
  };

  db.prepare(`
    INSERT INTO projects (id, title, status, priority, category, client, deadline, updated_at, data)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      status = excluded.status,
      priority = excluded.priority,
      category = excluded.category,
      client = excluded.client,
      deadline = excluded.deadline,
      updated_at = excluded.updated_at,
      data = excluded.data
  `).run(
    full.id,
    full.title,
    full.status,
    full.priority,
    full.category,
    full.client,
    full.deadline,
    full.updatedAt,
    JSON.stringify(full)
  );
  return full;
}

function upsertClient(db, client) {
  const now = new Date().toISOString();
  const full = {
    ...client,
    id: client.id || `cli-${crypto.randomUUID().slice(0, 8)}`,
    createdAt: client.createdAt || now,
    updatedAt: client.updatedAt || now
  };
  db.prepare(`
    INSERT INTO clients (id, name, status, updated_at, data)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      status = excluded.status,
      updated_at = excluded.updated_at,
      data = excluded.data
  `).run(
    full.id,
    full.name || '',
    full.status || 'lead',
    full.updatedAt,
    JSON.stringify(full)
  );
  return full;
}

function upsertDeal(db, deal) {
  const now = new Date().toISOString();
  const full = {
    ...deal,
    id: deal.id || `deal-${crypto.randomUUID().slice(0, 8)}`,
    createdAt: deal.createdAt || now,
    updatedAt: deal.updatedAt || now
  };
  db.prepare(`
    INSERT INTO deals (id, title, client_id, stage, updated_at, data)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      client_id = excluded.client_id,
      stage = excluded.stage,
      updated_at = excluded.updated_at,
      data = excluded.data
  `).run(
    full.id,
    full.title || '',
    full.clientId || '',
    full.stage || 'new',
    full.updatedAt,
    JSON.stringify(full)
  );
  return full;
}

export function createAppServer({ db = initDatabase(), apiToken = API_TOKEN } = {}) {
  return http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      sendJson(res, 204, {});
      return;
    }

    const url = new URL(req.url || '/', 'http://localhost');
    const pathname = url.pathname;

    if (pathname === '/api/health' && req.method === 'GET') {
      sendJson(res, 200, { ok: true, db: 'sqlite', authRequired: Boolean(apiToken) });
      return;
    }

    if (!pathname.startsWith('/api/')) {
      sendJson(res, 404, { error: 'Not found' });
      return;
    }

    if (!verifyToken(req, apiToken)) {
      sendJson(res, 401, { error: 'Unauthorized: invalid or missing Bearer token' });
      return;
    }

    try {
      // --- FULL SYNC ---
      if (pathname === '/api/sync' && req.method === 'GET') {
        const projects = parseRowData(db.prepare('SELECT data FROM projects').all());
        const clients = parseRowData(db.prepare('SELECT data FROM clients').all());
        const deals = parseRowData(db.prepare('SELECT data FROM deals').all());
        const metaRow = db.prepare("SELECT value FROM meta WHERE key = 'last_sync_at'").get();
        sendJson(res, 200, {
          projects,
          clients,
          deals,
          updatedAt: metaRow ? metaRow.value : null
        });
        return;
      }

      if (pathname === '/api/sync' && req.method === 'PUT') {
        const body = await readBody(req);
        const now = new Date().toISOString();
        const projects = Array.isArray(body.projects) ? body.projects : [];
        const clients = Array.isArray(body.clients) ? body.clients : [];
        const deals = Array.isArray(body.deals) ? body.deals : [];

        db.exec('BEGIN');
        try {
          db.exec('DELETE FROM projects');
          for (const p of projects) upsertProject(db, p);

          if (Array.isArray(body.clients)) {
            db.exec('DELETE FROM clients');
            for (const c of clients) upsertClient(db, c);
          }

          if (Array.isArray(body.deals)) {
            db.exec('DELETE FROM deals');
            for (const d of deals) upsertDeal(db, d);
          }

          db.prepare(`
            INSERT INTO meta (key, value) VALUES ('last_sync_at', ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value
          `).run(now);
          db.exec('COMMIT');
        } catch (err) {
          db.exec('ROLLBACK');
          throw err;
        }

        sendJson(res, 200, {
          ok: true,
          counts: { projects: projects.length, clients: clients.length, deals: deals.length },
          updatedAt: now
        });
        return;
      }

      // --- PROJECTS ---
      if (pathname === '/api/projects' && req.method === 'GET') {
        const statusFilter = url.searchParams.get('status');
        const searchFilter = (url.searchParams.get('search') || '').trim().toLowerCase();
        let projects = parseRowData(db.prepare('SELECT data FROM projects').all());
        if (statusFilter && statusFilter !== 'all') {
          projects = projects.filter((p) => p.status === statusFilter);
        }
        if (searchFilter) {
          projects = projects.filter(
            (p) =>
              (p.title || '').toLowerCase().includes(searchFilter) ||
              (p.description || '').toLowerCase().includes(searchFilter) ||
              (p.client || '').toLowerCase().includes(searchFilter)
          );
        }
        sendJson(res, 200, { projects });
        return;
      }

      if (pathname === '/api/projects' && req.method === 'POST') {
        const body = await readBody(req);
        if (!body.title) {
          sendJson(res, 400, { error: 'Field "title" is required' });
          return;
        }
        const saved = upsertProject(db, body);
        sendJson(res, 201, { project: saved });
        return;
      }

      const projectTaskMatch = pathname.match(/^\/api\/projects\/([^/]+)\/tasks(?:\/([^/]+))?$/);
      if (projectTaskMatch) {
        const projectId = decodeURIComponent(projectTaskMatch[1]);
        const taskId = projectTaskMatch[2] ? decodeURIComponent(projectTaskMatch[2]) : null;
        const row = db.prepare('SELECT data FROM projects WHERE id = ?').get(projectId);
        if (!row) {
          sendJson(res, 404, { error: 'Project not found' });
          return;
        }
        const project = JSON.parse(row.data);
        const tasks = Array.isArray(project.tasks) ? project.tasks : [];

        if (!taskId && req.method === 'POST') {
          const body = await readBody(req);
          if (!body.title) {
            sendJson(res, 400, { error: 'Field "title" is required' });
            return;
          }
          const newTask = {
            id: body.id || `task-${crypto.randomUUID().slice(0, 8)}`,
            title: body.title,
            completed: Boolean(body.completed),
            ...(body.dueDate ? { dueDate: body.dueDate } : {}),
            ...(body.assignedTo ? { assignedTo: body.assignedTo } : {})
          };
          project.tasks = [...tasks, newTask];
          project.updatedAt = new Date().toISOString();
          upsertProject(db, project);
          sendJson(res, 201, { task: newTask, project });
          return;
        }

        if (taskId && req.method === 'PATCH') {
          const body = await readBody(req);
          const idx = tasks.findIndex((t) => t.id === taskId);
          if (idx === -1) {
            sendJson(res, 404, { error: 'Task not found' });
            return;
          }
          tasks[idx] = { ...tasks[idx], ...body, id: taskId };
          project.tasks = tasks;
          project.updatedAt = new Date().toISOString();
          upsertProject(db, project);
          sendJson(res, 200, { task: tasks[idx], project });
          return;
        }
      }

      const projectMatch = pathname.match(/^\/api\/projects\/([^/]+)$/);
      if (projectMatch) {
        const projectId = decodeURIComponent(projectMatch[1]);
        if (req.method === 'GET') {
          const row = db.prepare('SELECT data FROM projects WHERE id = ?').get(projectId);
          if (!row) {
            sendJson(res, 404, { error: 'Project not found' });
            return;
          }
          sendJson(res, 200, { project: JSON.parse(row.data) });
          return;
        }
        if (req.method === 'PUT' || req.method === 'PATCH') {
          const row = db.prepare('SELECT data FROM projects WHERE id = ?').get(projectId);
          if (!row) {
            sendJson(res, 404, { error: 'Project not found' });
            return;
          }
          const existing = JSON.parse(row.data);
          const body = await readBody(req);
          const updated = upsertProject(db, {
            ...existing,
            ...body,
            id: projectId,
            updatedAt: new Date().toISOString()
          });
          sendJson(res, 200, { project: updated });
          return;
        }
        if (req.method === 'DELETE') {
          const info = db.prepare('DELETE FROM projects WHERE id = ?').run(projectId);
          if (info.changes === 0) {
            sendJson(res, 404, { error: 'Project not found' });
            return;
          }
          sendJson(res, 200, { ok: true, id: projectId });
          return;
        }
      }

      // --- CLIENTS & DEALS ---
      if (pathname === '/api/clients' && req.method === 'GET') {
        const clients = parseRowData(db.prepare('SELECT data FROM clients').all());
        sendJson(res, 200, { clients });
        return;
      }

      if (pathname === '/api/clients' && req.method === 'POST') {
        const body = await readBody(req);
        const saved = upsertClient(db, body);
        sendJson(res, 201, { client: saved });
        return;
      }

      if (pathname === '/api/deals' && req.method === 'GET') {
        const deals = parseRowData(db.prepare('SELECT data FROM deals').all());
        sendJson(res, 200, { deals });
        return;
      }

      if (pathname === '/api/deals' && req.method === 'POST') {
        const body = await readBody(req);
        const saved = upsertDeal(db, body);
        sendJson(res, 201, { deal: saved });
        return;
      }

      sendJson(res, 404, { error: 'Endpoint not found' });
    } catch (err) {
      const status = err.message === 'Invalid JSON' ? 400 : 500;
      sendJson(res, status, { error: err.message || 'Internal server error' });
    }
  });
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('index.js')) {
  if (!API_TOKEN) {
    console.warn('⚠️ [Project Tracker API] API_TOKEN is not set! Endpoints are open without authentication.');
  }
  const server = createAppServer();
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 [Project Tracker API] Listening on http://0.0.0.0:${PORT}`);
  });
}
