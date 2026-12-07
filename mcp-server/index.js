import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';

const BASE_URL = (process.env.TRACKER_URL || 'http://tracker.185.149.147.251.nip.io').replace(/\/+$/, '');
const API_TOKEN = (process.env.TRACKER_API_TOKEN || '').trim();

async function apiRequest(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(API_TOKEN ? { Authorization: `Bearer ${API_TOKEN}` } : {}),
    ...(options.headers || {})
  };
  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}: ${text}`);
  }
  return data;
}

const server = new Server(
  { name: 'project-tracker-mcp', version: '1.0.0' },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'list_projects',
      description: 'List projects from Project Tracker, optionally filtered by status or search query.',
      inputSchema: {
        type: 'object',
        properties: {
          status: {
            type: 'string',
            description: 'Optional status filter: all, backlog, in_progress, in_review, waiting_payment, completed, on_hold, cancelled'
          },
          search: {
            type: 'string',
            description: 'Optional search text matching title, description, or client'
          }
        }
      }
    },
    {
      name: 'get_project',
      description: 'Get full details of a project (tasks, milestones, notes, links, budget) by id or title substring.',
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Exact project ID' },
          title: { type: 'string', description: 'Case-insensitive title substring if id is unknown' }
        }
      }
    },
    {
      name: 'create_project',
      description: 'Create a new project in Project Tracker.',
      inputSchema: {
        type: 'object',
        required: ['title'],
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          client: { type: 'string' },
          category: { type: 'string' },
          status: { type: 'string' },
          priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] },
          deadline: { type: 'string', description: 'YYYY-MM-DD' },
          totalBudget: { type: 'number' },
          notes: { type: 'string' }
        }
      }
    },
    {
      name: 'update_project',
      description: 'Update fields of an existing project (status, priority, notes, description, deadline, etc.).',
      inputSchema: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          status: { type: 'string' },
          priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] },
          deadline: { type: 'string' },
          notes: { type: 'string' },
          totalBudget: { type: 'number' }
        }
      }
    },
    {
      name: 'add_project_task',
      description: 'Add a checklist task to a project.',
      inputSchema: {
        type: 'object',
        required: ['projectId', 'title'],
        properties: {
          projectId: { type: 'string' },
          title: { type: 'string' },
          dueDate: { type: 'string', description: 'YYYY-MM-DD' },
          completed: { type: 'boolean' }
        }
      }
    },
    {
      name: 'toggle_project_task',
      description: 'Mark a project task as completed or uncompleted, or rename it.',
      inputSchema: {
        type: 'object',
        required: ['projectId', 'taskId', 'completed'],
        properties: {
          projectId: { type: 'string' },
          taskId: { type: 'string' },
          completed: { type: 'boolean' },
          title: { type: 'string' }
        }
      }
    },
    {
      name: 'list_clients',
      description: 'List all CRM clients from Project Tracker.',
      inputSchema: { type: 'object', properties: {} }
    },
    {
      name: 'list_deals',
      description: 'List all CRM pipeline deals from Project Tracker.',
      inputSchema: { type: 'object', properties: {} }
    }
  ]
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args = {} } = request.params;
  try {
    let result;
    if (name === 'list_projects') {
      const qs = new URLSearchParams();
      if (args.status) qs.set('status', String(args.status));
      if (args.search) qs.set('search', String(args.search));
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      result = await apiRequest(`/api/projects${suffix}`);
    } else if (name === 'get_project') {
      if (args.id) {
        result = await apiRequest(`/api/projects/${encodeURIComponent(String(args.id))}`);
      } else if (args.title) {
        const { projects } = await apiRequest(`/api/projects?search=${encodeURIComponent(String(args.title))}`);
        const q = String(args.title).toLowerCase();
        const match = projects.find((p) => (p.title || '').toLowerCase().includes(q)) || projects[0];
        if (!match) throw new Error(`Project matching "${args.title}" not found`);
        result = { project: match };
      } else {
        throw new Error('Provide either "id" or "title"');
      }
    } else if (name === 'create_project') {
      result = await apiRequest('/api/projects', {
        method: 'POST',
        body: JSON.stringify(args)
      });
    } else if (name === 'update_project') {
      const { id, ...patch } = args;
      result = await apiRequest(`/api/projects/${encodeURIComponent(String(id))}`, {
        method: 'PUT',
        body: JSON.stringify(patch)
      });
    } else if (name === 'add_project_task') {
      const { projectId, ...taskBody } = args;
      result = await apiRequest(`/api/projects/${encodeURIComponent(String(projectId))}/tasks`, {
        method: 'POST',
        body: JSON.stringify(taskBody)
      });
    } else if (name === 'toggle_project_task') {
      const { projectId, taskId, ...patch } = args;
      result = await apiRequest(
        `/api/projects/${encodeURIComponent(String(projectId))}/tasks/${encodeURIComponent(String(taskId))}`,
        {
          method: 'PATCH',
          body: JSON.stringify(patch)
        }
      );
    } else if (name === 'list_clients') {
      result = await apiRequest('/api/clients');
    } else if (name === 'list_deals') {
      result = await apiRequest('/api/deals');
    } else {
      throw new Error(`Unknown tool: ${name}`);
    }

    return {
      content: [{ type: 'text', text: JSON.stringify(result, null, 2) }]
    };
  } catch (err) {
    return {
      isError: true,
      content: [{ type: 'text', text: `Error: ${err instanceof Error ? err.message : String(err)}` }]
    };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
