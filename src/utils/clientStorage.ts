import type {
  Client,
  ClientStats,
  ClientStatus,
  Deal,
  DealFollowUp,
  FollowUpChannel,
  PipelineStage
} from '../types/client';
import type { Project } from '../types/project';
import { formatTelegramHandle } from './messenger';

export interface FollowUpChannelOption {
  value: FollowUpChannel;
  label: string;
  badgeClass: string;
}

export const FOLLOW_UP_CHANNELS: FollowUpChannelOption[] = [
  {
    value: 'max',
    label: 'MAX',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  },
  {
    value: 'telegram',
    label: 'Telegram',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  },
  {
    value: 'call',
    label: 'Звонок',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  {
    value: 'whatsapp',
    label: 'WhatsApp',
    badgeClass: 'bg-green-500/15 text-green-300 border-green-500/30',
  },
  {
    value: 'meeting',
    label: 'Встреча',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  {
    value: 'email',
    label: 'Email',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  },
  {
    value: 'other',
    label: 'Другое',
    badgeClass: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  },
];

export const getFollowUpChannelMeta = (channel: FollowUpChannel): FollowUpChannelOption => {
  return FOLLOW_UP_CHANNELS.find((c) => c.value === channel) || FOLLOW_UP_CHANNELS[FOLLOW_UP_CHANNELS.length - 1];
};

export const getLocalIsoDate = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const addDaysLocalIso = (days: number, baseIso?: string): string => {
  const base = baseIso ? new Date(`${baseIso}T12:00:00`) : new Date();
  const target = Number.isNaN(base.getTime()) ? new Date() : base;
  target.setDate(target.getDate() + days);
  return getLocalIsoDate(target);
};

export const sortFollowUpsDesc = (followUps?: DealFollowUp[]): DealFollowUp[] => {
  if (!followUps || followUps.length === 0) return [];
  return [...followUps].sort((a, b) => {
    const byDate = (b.date || '').localeCompare(a.date || '');
    if (byDate !== 0) return byDate;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
};

const CLIENTS_STORAGE_KEY = 'antigravity_clients_data_v1';
const DEALS_STORAGE_KEY = 'antigravity_deals_data_v1';
const DORMANT_MIGRATION_FLAG_KEY = 'antigravity_deals_migrated_dormant_v1';

export const isClosedDealStage = (stage: PipelineStage): boolean => {
  return stage === 'deal_won' || stage === 'deal_lost';
};

/**
 * Returns the effective next follow-up date for a client.
 * When the client has deals in the pipeline, active deals are the source of truth
 * so stale legacy dates on Client do not override updated deal follow-ups.
 */
export const getEffectiveClientFollowUp = (
  client: Client,
  clientDeals: Deal[] = []
): string | undefined => {
  if (clientDeals.length === 0) {
    return client.nextFollowUp || undefined;
  }

  const activeDeals = clientDeals.filter((d) => !isClosedDealStage(d.stage));
  if (activeDeals.length > 0) {
    const activeDates = activeDeals
      .map((d) => d.nextFollowUp)
      .filter((d): d is string => Boolean(d))
      .sort();
    return activeDates[0];
  }

  // All deals for this client are closed (won or lost).
  if (clientDeals.every((d) => d.stage === 'deal_lost')) {
    return undefined;
  }

  if (!client.nextFollowUp) {
    return undefined;
  }

  // Ignore legacy client.nextFollowUp if it matches a closed deal or predates the deal closure.
  if (clientDeals.some((d) => d.nextFollowUp === client.nextFollowUp)) {
    return undefined;
  }

  const maxDealUpdatedAt = clientDeals.reduce(
    (latest, d) => (d.updatedAt && d.updatedAt > latest ? d.updatedAt : latest),
    ''
  );
  if (maxDealUpdatedAt && (!client.updatedAt || client.updatedAt <= maxDealUpdatedAt)) {
    return undefined;
  }

  return client.nextFollowUp;
};

export const syncClientFollowUp = (client: Client, clientDeals: Deal[]): Client => {
  const nextFollowUp = getEffectiveClientFollowUp(client, clientDeals);
  if (client.nextFollowUp === nextFollowUp) {
    return client;
  }
  return {
    ...client,
    nextFollowUp,
  };
};

export const getStoredClients = (): Client[] => {
  try {
    const raw = localStorage.getItem(CLIENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Error reading clients from localStorage:', err);
    return [];
  }
};

export const saveClients = (clients: Client[]): void => {
  try {
    localStorage.setItem(CLIENTS_STORAGE_KEY, JSON.stringify(clients));
  } catch (err) {
    console.error('Error saving clients to localStorage:', err);
  }
};

function inferClientPipelineStage(client: Client): PipelineStage {
  if (client.pipelineStage) return client.pipelineStage;
  if (client.status === 'lead') return 'negotiation';
  if (client.status === 'dormant') return 'deal_lost';
  return 'deal_won';
}

export const getStoredDeals = (clients: Client[] = []): Deal[] => {
  try {
    const raw = localStorage.getItem(DEALS_STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }

    // One-time auto-migration from legacy single-deal fields on Client
    if (clients.length > 0) {
      const migrated: Deal[] = clients
        .filter((c) => c.pipelineStage || c.dealValue || c.status === 'lead' || c.status === 'dormant')
        .map((c, idx) => ({
          id: `deal-migrated-${c.id}-${idx}`,
          clientId: c.id,
          title: c.company ? `Сделка: ${c.company}` : `Сделка: ${c.name}`,
          stage: inferClientPipelineStage(c),
          value: c.dealValue,
          nextFollowUp: c.nextFollowUp,
          notes: c.notes,
          tags: c.tags,
          createdAt: c.createdAt || new Date().toISOString(),
          updatedAt: c.updatedAt || new Date().toISOString(),
        }));
      localStorage.setItem(DEALS_STORAGE_KEY, JSON.stringify(migrated));
      localStorage.setItem(DORMANT_MIGRATION_FLAG_KEY, '1');
      return migrated;
    }

    return [];
  } catch (err) {
    console.error('Error reading deals from localStorage:', err);
    return [];
  }
};

/**
 * One-time recovery for dormant / deal_lost clients that had no Deal created
 * during the initial multi-deal migration.
 */
export const migrateMissingDormantDeals = (
  clients: Client[],
  existingDeals: Deal[]
): Deal[] | null => {
  try {
    if (localStorage.getItem(DORMANT_MIGRATION_FLAG_KEY) === '1') {
      return null;
    }

    const clientIdsWithDeals = new Set(existingDeals.map((d) => d.clientId));
    const missingDeals: Deal[] = clients
      .filter(
        (c) =>
          !clientIdsWithDeals.has(c.id) &&
          (c.status === 'dormant' || c.pipelineStage === 'deal_lost')
      )
      .map((c, idx) => ({
        id: `deal-migrated-lost-${c.id}-${idx}`,
        clientId: c.id,
        title: c.company ? `Сделка: ${c.company}` : `Сделка: ${c.name}`,
        stage: 'deal_lost' as const,
        value: c.dealValue,
        notes: c.notes,
        tags: c.tags,
        createdAt: c.createdAt || new Date().toISOString(),
        updatedAt: c.updatedAt || new Date().toISOString(),
      }));

    localStorage.setItem(DORMANT_MIGRATION_FLAG_KEY, '1');
    if (missingDeals.length === 0) {
      return null;
    }

    const updated = [...existingDeals, ...missingDeals];
    saveDeals(updated);
    return updated;
  } catch (err) {
    console.error('Error migrating dormant deals:', err);
    return null;
  }
};

export const reconcileClientsFollowUp = (
  clients: Client[],
  deals: Deal[],
  targetClientIds?: Set<string>
): { clients: Client[]; changed: boolean } => {
  const dealsByClient = new Map<string, Deal[]>();
  deals.forEach((d) => {
    const list = dealsByClient.get(d.clientId) || [];
    list.push(d);
    dealsByClient.set(d.clientId, list);
  });

  let changed = false;
  const nextClients = clients.map((c) => {
    if (targetClientIds && !targetClientIds.has(c.id)) {
      return c;
    }
    const clientDeals = dealsByClient.get(c.id) || [];
    if (clientDeals.length === 0) {
      return c;
    }
    const synced = syncClientFollowUp(c, clientDeals);
    if (synced !== c) {
      changed = true;
    }
    return synced;
  });

  return { clients: nextClients, changed };
};

export const saveDeals = (deals: Deal[]): void => {
  try {
    localStorage.setItem(DEALS_STORAGE_KEY, JSON.stringify(deals));
  } catch (err) {
    console.error('Error saving deals to localStorage:', err);
  }
};

export const calculateClientStats = (
  client: Client,
  projects: Project[],
  clientDeals: Deal[] = []
): ClientStats => {
  const normName = client.name.trim().toLowerCase();
  const normCompany = client.company ? client.company.trim().toLowerCase() : '';

  const matchedProjects = projects.filter((p) => {
    const pClient = p.client.trim().toLowerCase();
    return pClient === normName || (normCompany && pClient === normCompany);
  });

  const totalProjectsCount = matchedProjects.length;
  const activeProjectsCount = matchedProjects.filter(
    (p) => p.status !== 'completed' && p.status !== 'cancelled'
  ).length;
  const completedProjectsCount = matchedProjects.filter((p) => p.status === 'completed').length;

  let totalRevenueLtv = 0;
  let totalContractValue = 0;
  let latestActivity: string | undefined = client.updatedAt || client.createdAt;

  matchedProjects.forEach((p) => {
    if (p.status !== 'cancelled') {
      totalContractValue += p.totalBudget || 0;
    }
    (p.payments || []).forEach((pay) => {
      if (pay.isPaid) {
        totalRevenueLtv += pay.amount || 0;
      }
    });

    if (p.updatedAt && (!latestActivity || p.updatedAt > latestActivity)) {
      latestActivity = p.updatedAt;
    }
  });

  const pendingDebt = Math.max(0, totalContractValue - totalRevenueLtv);

  // Check if follow up is due (today or in the past)
  let isFollowUpDue = false;
  const effectiveFollowUp = getEffectiveClientFollowUp(client, clientDeals);
  if (effectiveFollowUp) {
    const today = getLocalIsoDate();
    isFollowUpDue = effectiveFollowUp <= today;
  }

  return {
    totalProjectsCount,
    activeProjectsCount,
    completedProjectsCount,
    totalRevenueLtv,
    totalContractValue,
    pendingDebt,
    lastActivityDate: latestActivity,
    isFollowUpDue
  };
};

export const seedClientsFromProjects = (projects: Project[], existingClients: Client[]): Client[] => {
  const existingNames = new Set(
    existingClients.map((c) => c.name.trim().toLowerCase())
  );

  const newClients: Client[] = [];

  projects.forEach((p) => {
    const rawName = p.client.trim();
    if (!rawName) return;

    const norm = rawName.toLowerCase();
    if (existingNames.has(norm)) return;

    existingNames.add(norm);

    // Guess contact details
    let telegram: string | undefined;
    let phone: string | undefined;
    let email: string | undefined;

    const contact = (p.clientContact || '').trim();
    if (contact.startsWith('@') || contact.includes('t.me/')) {
      telegram = formatTelegramHandle(contact);
    } else if (contact.includes('@')) {
      email = contact;
    } else if (/[\d+]{7,}/.test(contact)) {
      phone = contact;
    } else if (contact) {
      telegram = formatTelegramHandle(contact);
    }

    // Determine status
    let status: ClientStatus = 'regular';
    const clientProjects = projects.filter((item) => item.client.trim().toLowerCase() === norm);
    const hasActive = clientProjects.some((item) => item.status !== 'completed' && item.status !== 'cancelled');
    const totalPaid = clientProjects.reduce(
      (sum, item) => sum + (item.payments || []).filter((pm) => pm.isPaid).reduce((s, pm) => s + pm.amount, 0),
      0
    );

    if (totalPaid >= 300000) {
      status = 'vip';
    } else if (hasActive) {
      status = 'active';
    } else if (clientProjects.every((item) => item.status === 'completed')) {
      status = 'regular';
    }

    const categories = Array.from(new Set(clientProjects.map((item) => item.category).filter(Boolean)));

    newClients.push({
      id: 'client-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      name: rawName,
      company: rawName.includes('ИП ') || rawName.includes('ООО ') ? rawName : undefined,
      telegram,
      phone,
      whatsapp: phone,
      max: phone,
      email,
      status,
      tags: categories,
      notes: `Клиент импортирован из проектов трекера. Связанных проектов: ${clientProjects.length}.`,
      createdAt: p.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  });

  return [...existingClients, ...newClients];
};
