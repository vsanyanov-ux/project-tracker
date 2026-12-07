import { useState, useEffect, useMemo, useRef } from 'react';
import type { Project, ProjectStatus, FilterOptions, ViewMode, MainTab } from './types/project';
import type { Client, Deal, PipelineStage } from './types/client';
import { DEFAULT_CATEGORIES } from './types/project';
import { getStoredProjects, saveProjects, resetToDefaultProjects, exportProjectsToJson, importProjectsFromJson } from './utils/storage';
import {
  getStoredClients,
  saveClients,
  getStoredDeals,
  saveDeals,
  seedClientsFromProjects,
  migrateMissingDormantDeals,
  reconcileClientsFollowUp
} from './utils/clientStorage';
import { PRIORITY_WEIGHTS, calculateProjectProgress, calculateProjectFinancials } from './utils/formatters';
import { BackgroundGlow } from './components/BackgroundGlow';
import { Header } from './components/Header';
import { FinancialSummary } from './components/FinancialSummary';
import { ProjectCard } from './components/ProjectCard';
import { KanbanBoard } from './components/KanbanBoard';
import { ProjectTableView } from './components/ProjectTableView';
import { ArchiveView } from './components/ArchiveView';
import { CrmView } from './components/CrmView';
import { RaciDashboard } from './components/raci/RaciDashboard';
import { ProjectDetailModal } from './components/ProjectDetailModal';
import { ProjectFormModal } from './components/ProjectFormModal';
import { ClientFormModal } from './components/ClientFormModal';
import { DealFormModal } from './components/DealFormModal';
import { AiSettingsModal } from './components/AiSettingsModal';
import { SyncSettingsModal } from './components/SyncSettingsModal';
import { getSyncToken, pullSyncData, pushSyncData } from './services/syncApi';
import { Plus, FolderSearch, CheckCircle } from 'lucide-react';
import confetti from 'canvas-confetti';

export function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [currentTab, setCurrentTab] = useState<MainTab>(() => {
    try {
      const saved = localStorage.getItem('antigravity_current_tab_v2');
      if (saved === 'clients' || saved === 'active' || saved === 'archive' || saved === 'raci') {
        return saved;
      }
    } catch {}
    return 'clients';
  });

  const handleTabChange = (tab: MainTab) => {
    setCurrentTab(tab);
    try {
      localStorage.setItem('antigravity_current_tab_v2', tab);
    } catch {}
  };

  const [clientInitialStage, setClientInitialStage] = useState<PipelineStage | undefined>(undefined);
  const [viewMode, setViewModeState] = useState<ViewMode>(() => {
    try {
      const saved = localStorage.getItem('antigravity_view_mode_v1');
      if (saved === 'kanban' || saved === 'grid' || saved === 'table') {
        return saved;
      }
    } catch {}
    return 'kanban';
  });

  const setViewMode = (mode: ViewMode) => {
    setViewModeState(mode);
    try {
      localStorage.setItem('antigravity_view_mode_v1', mode);
    } catch {}
  };
  
  // Selected project for deep drill-down view
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  // Form Modal state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [prefilledClientForProject, setPrefilledClientForProject] = useState<Client | null>(null);
  const [prefilledDealForProject, setPrefilledDealForProject] = useState<Deal | null>(null);

  // Client Modal state
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);

  // Deal Modal state
  const [isDealModalOpen, setIsDealModalOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const [dealInitialStage, setDealInitialStage] = useState<PipelineStage | undefined>(undefined);
  const [dealPreselectedClientId, setDealPreselectedClientId] = useState<string | undefined>(undefined);

  // AI Settings Modal state
  const [isAiSettingsOpen, setIsAiSettingsOpen] = useState(false);

  // Server Sync Modal state
  const [isSyncSettingsOpen, setIsSyncSettingsOpen] = useState(false);
  const [hasSyncToken, setHasSyncToken] = useState(() => !!getSyncToken());
  const isSyncReadyRef = useRef(false);
  const skipNextPushRef = useRef(false);

  // Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  // Filters State
  const [filters, setFilters] = useState<FilterOptions>({
    search: '',
    status: 'all',
    category: 'all',
    priority: 'all',
    sortBy: 'deadline',
    sortOrder: 'asc'
  });

  // Load from storage on mount
  useEffect(() => {
    const loadedProjects = getStoredProjects();
    setProjects(loadedProjects);

    const loadedClients = getStoredClients();
    let effectiveClients = loadedClients;
    if (loadedClients.length === 0 && loadedProjects.length > 0) {
      effectiveClients = seedClientsFromProjects(loadedProjects, []);
      setClients(effectiveClients);
      saveClients(effectiveClients);
    } else {
      setClients(loadedClients);
    }

    let loadedDeals = getStoredDeals(effectiveClients);
    const migratedDormantDeals = migrateMissingDormantDeals(effectiveClients, loadedDeals);
    if (migratedDormantDeals) {
      loadedDeals = migratedDormantDeals;
    }

    const reconciled = reconcileClientsFollowUp(effectiveClients, loadedDeals);
    if (reconciled.changed) {
      effectiveClients = reconciled.clients;
      setClients(effectiveClients);
      saveClients(effectiveClients);
    }

    setDeals(loadedDeals);
    isSyncReadyRef.current = true;

    const token = getSyncToken();
    if (token) {
      pullSyncData(token)
        .then((remote) => {
          if (remote && Array.isArray(remote.projects) && remote.projects.length > 0) {
            skipNextPushRef.current = true;
            setProjects(remote.projects);
            saveProjects(remote.projects);
            if (Array.isArray(remote.clients)) {
              setClients(remote.clients);
              saveClients(remote.clients);
            }
            if (Array.isArray(remote.deals)) {
              setDeals(remote.deals);
              saveDeals(remote.deals);
            }
          }
        })
        .catch((err) => {
          console.warn('Auto-pull from server failed:', err);
        });
    }
  }, []);

  // Debounced auto-push to server when data changes
  useEffect(() => {
    if (!isSyncReadyRef.current || !hasSyncToken) return;
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }
    const token = getSyncToken();
    if (!token) return;
    const timer = setTimeout(() => {
      pushSyncData(token, { projects, clients, deals }).catch((err) => {
        console.warn('Auto-push to server failed:', err);
      });
    }, 800);
    return () => clearTimeout(timer);
  }, [projects, clients, deals, hasSyncToken]);

  const syncClientsWithDeals = (nextDeals: Deal[], targetClientIds: (string | undefined)[]) => {
    const ids = new Set(targetClientIds.filter((id): id is string => Boolean(id)));
    if (ids.size === 0) return;
    const reconciled = reconcileClientsFollowUp(clients, nextDeals, ids);
    if (reconciled.changed) {
      setClients(reconciled.clients);
      saveClients(reconciled.clients);
    }
  };

  // Update Filters helper
  const handleFilterChange = (newFilters: Partial<FilterOptions>) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
  };

  // Helper for archive status check (completed or cancelled)
  const isArchivedProject = (p: Project) => p.status === 'completed' || p.status === 'cancelled';

  // Active & Archive counts
  const activeCount = useMemo(() => projects.filter(p => !isArchivedProject(p)).length, [projects]);
  const archiveCount = useMemo(() => projects.filter(isArchivedProject).length, [projects]);

  // Unique Categories list (including default presets)
  const categories = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    projects.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [projects]);

  // Filtered and Sorted Projects based on currentTab (Active vs Archive)
  const filteredProjects = useMemo(() => {
    // 1. Separate base projects by tab
    const baseProjects = currentTab === 'archive'
      ? projects.filter(isArchivedProject)
      : projects.filter(p => !isArchivedProject(p));

    const filtered = baseProjects.filter((p) => {
      // Search
      if (filters.search) {
        const query = filters.search.toLowerCase();
        const inTitle = p.title.toLowerCase().includes(query);
        const inClient = p.client.toLowerCase().includes(query);
        const inDesc = (p.description || '').toLowerCase().includes(query);
        const inCategory = (p.category || '').toLowerCase().includes(query);
        const inTasks = (p.tasks || []).some(t => t.title.toLowerCase().includes(query));
        if (!inTitle && !inClient && !inDesc && !inCategory && !inTasks) return false;
      }

      // Status filter
      if (filters.status !== 'all' && p.status !== filters.status) {
        return false;
      }

      // Category
      if (filters.category !== 'all' && p.category !== filters.category) {
        return false;
      }

      // Priority
      if (filters.priority !== 'all' && p.priority !== filters.priority) {
        return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      let res = 0;
      if (filters.sortBy === 'priority') {
        const weightA = PRIORITY_WEIGHTS[a.priority] || 0;
        const weightB = PRIORITY_WEIGHTS[b.priority] || 0;
        res = weightA - weightB;
      } else if (filters.sortBy === 'deadline') {
        const timeA = a.deadline ? new Date(a.deadline).getTime() : 0;
        const timeB = b.deadline ? new Date(b.deadline).getTime() : 0;
        res = timeA - timeB;
      } else if (filters.sortBy === 'progress') {
        res = calculateProjectProgress(a) - calculateProjectProgress(b);
      } else if (filters.sortBy === 'budget') {
        res = (calculateProjectFinancials(a).total) - (calculateProjectFinancials(b).total);
      } else if (filters.sortBy === 'title') {
        res = a.title.localeCompare(b.title, 'ru');
      } else if (filters.sortBy === 'updatedAt') {
        const timeA = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
        const timeB = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
        res = timeA - timeB;
      }

      return filters.sortOrder === 'asc' ? res : -res;
    });
  }, [projects, filters, currentTab]);

  // CRUD Operations
  const handleUpdateProject = (updated: Project) => {
    const prev = projects.find((p) => p.id === updated.id);
    const updatedList = projects.map((p) => (p.id === updated.id ? updated : p));
    setProjects(updatedList);
    saveProjects(updatedList);

    const prevArchived = prev ? isArchivedProject(prev) : false;
    const nextArchived = isArchivedProject(updated);

    if (updated.status === 'completed' && prev?.status !== 'completed') {
      confetti({
        particleCount: 70,
        spread: 70,
        origin: { y: 0.6 }
      });
      showToast(`Проект "${updated.title}" завершён и перемещён в Архив! 📦 🎉`);
    } else if (updated.status === 'cancelled' && prev?.status !== 'cancelled') {
      showToast(`Проект "${updated.title}" отменён и перемещён в Архив! 📦 (Бюджет и долг сброшены)`);
    } else if (prevArchived && !nextArchived) {
      showToast(`Проект "${updated.title}" возвращён в активные проекты! 🚀`);
    } else {
      showToast(`Проект "${updated.title}" обновлен`);
    }
  };

  const handleSaveProjectFromForm = (savedProject: Project) => {
    const exists = projects.some((p) => p.id === savedProject.id);
    let updatedList: Project[];
    if (exists) {
      updatedList = projects.map((p) => (p.id === savedProject.id ? savedProject : p));
      showToast(`Проект "${savedProject.title}" сохранен`);
    } else {
      updatedList = [savedProject, ...projects];
      showToast(`Проект "${savedProject.title}" успешно создан! 🎉`);
    }
    setProjects(updatedList);
    saveProjects(updatedList);
    setEditingProject(null);

    // If project was launched from a deal or client, update them and switch to active tab
    let nextDeals = deals;
    if (prefilledDealForProject) {
      nextDeals = deals.map((d) =>
        d.id === prefilledDealForProject.id
          ? { ...d, stage: 'deal_won' as const, projectId: savedProject.id, updatedAt: new Date().toISOString() }
          : d
      );
      setDeals(nextDeals);
      saveDeals(nextDeals);
      setPrefilledDealForProject(null);
    }

    if (prefilledClientForProject) {
      const updatedClients = clients.map((c) => {
        if (c.id === prefilledClientForProject.id) {
          return {
            ...c,
            status: 'active' as const,
            pipelineStage: 'deal_won' as const,
            updatedAt: new Date().toISOString()
          };
        }
        return c;
      });
      const reconciled = reconcileClientsFollowUp(updatedClients, nextDeals, new Set([prefilledClientForProject.id]));
      setClients(reconciled.clients);
      saveClients(reconciled.clients);
      setPrefilledClientForProject(null);
      handleTabChange('active');
    } else if (prefilledDealForProject) {
      syncClientsWithDeals(nextDeals, [prefilledDealForProject.clientId]);
    }
  };

  const handleUpdateDealStage = (dealId: string, newStage: PipelineStage) => {
    const targetDeal = deals.find((d) => d.id === dealId);
    const updatedDeals = deals.map((d) =>
      d.id === dealId ? { ...d, stage: newStage, updatedAt: new Date().toISOString() } : d
    );
    setDeals(updatedDeals);
    saveDeals(updatedDeals);
    if (targetDeal) {
      syncClientsWithDeals(updatedDeals, [targetDeal.clientId]);
    }
    showToast('Стадия сделки в воронке обновлена');
  };

  const handleOpenNewDeal = (stage?: PipelineStage, preselectedClientId?: string) => {
    setEditingDeal(null);
    setDealInitialStage(stage);
    setDealPreselectedClientId(preselectedClientId);
    setIsDealModalOpen(true);
  };

  const handleSaveDeal = (savedDeal: Deal) => {
    const prevDeal = deals.find((d) => d.id === savedDeal.id);
    const exists = Boolean(prevDeal);
    let updatedList: Deal[];
    if (exists) {
      updatedList = deals.map((d) => (d.id === savedDeal.id ? savedDeal : d));
      showToast(`Сделка "${savedDeal.title}" обновлена`);
    } else {
      updatedList = [savedDeal, ...deals];
      showToast(`Сделка "${savedDeal.title}" добавлена в воронку! 🚀`);
    }
    setDeals(updatedList);
    saveDeals(updatedList);
    syncClientsWithDeals(updatedList, [prevDeal?.clientId, savedDeal.clientId]);
    setEditingDeal(null);
  };

  const handleDeleteDeal = (dealId: string) => {
    const deal = deals.find((d) => d.id === dealId);
    const updatedList = deals.filter((d) => d.id !== dealId);
    setDeals(updatedList);
    saveDeals(updatedList);
    if (deal) {
      syncClientsWithDeals(updatedList, [deal.clientId]);
    }
    showToast(`Сделка "${deal?.title || ''}" удалена`);
  };

  const handleCreateProjectForDeal = (deal: Deal, client?: Client) => {
    setEditingProject(null);
    setPrefilledClientForProject(client || null);
    setPrefilledDealForProject(deal);
    setIsFormModalOpen(true);
  };

  const handleOpenNewClient = (stage?: PipelineStage) => {
    setEditingClient(null);
    setClientInitialStage(stage);
    setIsClientModalOpen(true);
  };

  const handleDeleteProject = (projectId: string) => {
    const proj = projects.find(p => p.id === projectId);
    const updatedList = projects.filter((p) => p.id !== projectId);
    setProjects(updatedList);
    saveProjects(updatedList);
    if (selectedProjectId === projectId) {
      setSelectedProjectId(null);
    }
    showToast(`Проект "${proj?.title || ''}" удален`);
  };

  const handleQuickStatusChange = (projectId: string, newStatus: ProjectStatus) => {
    const proj = projects.find(p => p.id === projectId);
    const updatedList = projects.map((p) => {
      if (p.id === projectId) {
        return {
          ...p,
          status: newStatus,
          updatedAt: new Date().toISOString()
        };
      }
      return p;
    });
    setProjects(updatedList);
    saveProjects(updatedList);

    const prevArchived = proj ? isArchivedProject(proj) : false;
    const nextArchived = newStatus === 'completed' || newStatus === 'cancelled';

    if (newStatus === 'completed') {
      confetti({
        particleCount: 70,
        spread: 70,
        origin: { y: 0.6 }
      });
      showToast(`Проект "${proj?.title || ''}" завершён и перемещён в Архив! 📦 🎉`);
    } else if (newStatus === 'cancelled') {
      showToast(`Проект "${proj?.title || ''}" отменён и перемещён в Архив! 📦 (Бюджет и долг сброшены)`);
    } else if (prevArchived && !nextArchived) {
      showToast(`Проект "${proj?.title || ''}" возвращён в активные проекты! 🚀`);
    } else {
      showToast('Статус проекта обновлен');
    }
  };

  // Restore Project from Archive
  const handleRestoreFromArchive = (projectId: string) => {
    handleQuickStatusChange(projectId, 'in_progress');
  };

  // Client CRUD Operations
  const handleSaveClient = (savedClient: Client) => {
    const exists = clients.some((c) => c.id === savedClient.id);
    let updatedList: Client[];
    if (exists) {
      updatedList = clients.map((c) => (c.id === savedClient.id ? savedClient : c));
      showToast(`Клиент "${savedClient.name}" обновлен`);
    } else {
      updatedList = [savedClient, ...clients];
      showToast(`Клиент "${savedClient.name}" добавлен в CRM! 🎉`);
    }

    // If a new client (or client with no deals yet) was created with pipeline info, ensure a Deal exists in the funnel
    const hasDealsForClient = deals.some((d) => d.clientId === savedClient.id);
    const shouldCreateDeal =
      !hasDealsForClient &&
      !exists &&
      Boolean(
        clientInitialStage ||
          savedClient.status === 'lead' ||
          savedClient.status === 'dormant' ||
          (savedClient.pipelineStage && savedClient.pipelineStage !== 'deal_won') ||
          savedClient.dealValue
      );

    let nextDeals = deals;
    if (shouldCreateDeal) {
      const stage: PipelineStage =
        savedClient.pipelineStage ||
        (savedClient.status === 'dormant' ? 'deal_lost' : 'new_lead');
      const newDeal: Deal = {
        id: 'deal-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        clientId: savedClient.id,
        title: savedClient.company ? `Сделка: ${savedClient.company}` : `Сделка: ${savedClient.name}`,
        stage,
        value: savedClient.dealValue,
        nextFollowUp: savedClient.nextFollowUp,
        notes: savedClient.notes,
        tags: savedClient.tags,
        createdAt: savedClient.createdAt || new Date().toISOString(),
        updatedAt: savedClient.updatedAt || new Date().toISOString(),
      };
      nextDeals = [newDeal, ...deals];
      setDeals(nextDeals);
      saveDeals(nextDeals);
    }

    const reconciled = reconcileClientsFollowUp(updatedList, nextDeals, new Set([savedClient.id]));
    setClients(reconciled.clients);
    saveClients(reconciled.clients);
    setEditingClient(null);
  };

  const handleDeleteClient = (clientId: string) => {
    const client = clients.find((c) => c.id === clientId);
    const updatedList = clients.filter((c) => c.id !== clientId);
    setClients(updatedList);
    saveClients(updatedList);

    const updatedDeals = deals.filter((d) => d.clientId !== clientId);
    if (updatedDeals.length !== deals.length) {
      setDeals(updatedDeals);
      saveDeals(updatedDeals);
    }

    showToast(`Клиент "${client?.name || ''}" удален из CRM базы`);
  };

  const handleSyncClientsFromProjects = () => {
    const prevCount = clients.length;
    const merged = seedClientsFromProjects(projects, clients);
    const newCount = merged.length - prevCount;
    setClients(merged);
    saveClients(merged);
    if (newCount > 0) {
      showToast(`Собрано новых клиентов из проектов: ${newCount}! 🚀`);
    } else {
      showToast('Все клиенты из проектов уже занесены в CRM базу.');
    }
  };

  const handleCreateProjectForClient = (client: Client) => {
    setEditingProject(null);
    setPrefilledClientForProject(client);
    setPrefilledDealForProject(null);
    setIsFormModalOpen(true);
  };

  // Export / Import / Reset
  const handleExportData = () => {
    exportProjectsToJson(projects, clients, deals);
    showToast('Полный бэкап проектов и CRM базы экспортирован в JSON');
  };

  const handleImportData = async (file: File) => {
    try {
      const imported = await importProjectsFromJson(file);
      setProjects(imported.projects);
      if (imported.clients && imported.clients.length > 0) {
        setClients(imported.clients);
      }
      if (imported.deals && imported.deals.length > 0) {
        setDeals(imported.deals);
      }
      if (imported.clients && imported.clients.length > 0) {
        showToast(`Импортировано ${imported.projects.length} проектов и ${imported.clients.length} клиентов!`);
      } else {
        showToast(`Успешно импортировано ${imported.projects.length} проектов!`);
      }
    } catch (err: any) {
      alert(err.message || 'Ошибка импорта файла');
    }
  };

  const handleResetData = () => {
    const defaults = resetToDefaultProjects();
    setProjects(defaults);
    const seeded = seedClientsFromProjects(defaults, []);
    setClients(seeded);
    saveClients(seeded);
    showToast('Данные сброшены к 5 стартовым проектам и клиентам');
  };

  const currentSelectedProject = projects.find((p) => p.id === selectedProjectId) || null;
  const editingClientDeals = useMemo(
    () => (editingClient ? deals.filter((d) => d.clientId === editingClient.id) : undefined),
    [editingClient, deals]
  );

  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 selection:bg-indigo-500 selection:text-white font-sans relative">
      {/* Aurora Ambient Glowing Backdrops */}
      <BackgroundGlow />

      {/* Main Container */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        
        {/* Header with Search, Switcher & Quick Filters */}
        <Header
          filters={filters}
          onFilterChange={handleFilterChange}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onOpenNewProject={() => {
            setEditingProject(null);
            setPrefilledClientForProject(null);
            setIsFormModalOpen(true);
          }}
          onOpenNewClient={() => handleOpenNewClient()}
          onExportData={handleExportData}
          onImportData={handleImportData}
          onResetData={handleResetData}
          categories={categories}
          currentTab={currentTab}
          onTabChange={handleTabChange}
          activeCount={activeCount}
          archiveCount={archiveCount}
          clientsCount={clients.length}
          onOpenAiSettings={() => setIsAiSettingsOpen(true)}
          onOpenSyncSettings={() => setIsSyncSettingsOpen(true)}
          isSyncConnected={hasSyncToken}
        />

        {/* Section View: RACI vs Active vs Archive vs CRM */}
        {currentTab === 'raci' ? (
          /* RACI Framework Section View */
          <RaciDashboard
            onShowToast={showToast}
            onGoToProjects={() => {
              handleTabChange('active');
              handleFilterChange({ status: 'all' });
            }}
            onGoToCrm={() => handleTabChange('clients')}
            onOpenAiSettings={() => setIsAiSettingsOpen(true)}
          />
        ) : currentTab === 'archive' ? (
          /* Archive Section View */
          <ArchiveView
            projects={filteredProjects}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onOpenDetail={(p) => setSelectedProjectId(p.id)}
            onRestoreProject={handleRestoreFromArchive}
            onUpdateStatus={handleQuickStatusChange}
            onGoToActive={() => {
              handleTabChange('active');
              handleFilterChange({ status: 'all' });
            }}
          />
        ) : currentTab === 'clients' ? (
          /* CRM Clients Section View */
          <CrmView
            clients={clients}
            deals={deals}
            projects={projects}
            onOpenNewClient={handleOpenNewClient}
            onEditClient={(c) => {
              setEditingClient(c);
              setIsClientModalOpen(true);
            }}
            onDeleteClient={handleDeleteClient}
            onCreateProjectForClient={handleCreateProjectForClient}
            onOpenProjectDetail={(id) => setSelectedProjectId(id)}
            onSyncFromProjects={handleSyncClientsFromProjects}
            onOpenNewDeal={handleOpenNewDeal}
            onEditDeal={(d) => {
              setEditingDeal(d);
              setIsDealModalOpen(true);
            }}
            onDeleteDeal={handleDeleteDeal}
            onUpdateDealStage={handleUpdateDealStage}
            onCreateProjectForDeal={handleCreateProjectForDeal}
            externalSearch={filters.search}
          />
        ) : (
          /* Active Projects Section View */
          <>
            {/* Top Financial & Analytics Summary Bar */}
            <FinancialSummary 
              projects={projects}
              onFilterStatus={(st) => handleFilterChange({ status: st })}
              onOpenArchive={() => setCurrentTab('archive')}
            />

            {/* View Content: Grid / Kanban / Table */}
            {filteredProjects.length === 0 ? (
              /* Empty State for Active Projects */
              <div className="glass-panel rounded-3xl p-12 text-center border border-white/10 max-w-xl mx-auto my-12 shadow-2xl">
                <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center mx-auto mb-4 text-indigo-400">
                  <FolderSearch className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Активные проекты не найдены</h3>
                <p className="text-xs text-slate-400 mb-6">
                  {filters.search || filters.status !== 'all' || filters.category !== 'all' || filters.priority !== 'all'
                    ? 'По выбранным фильтрам ничего не найдено. Попробуйте сбросить фильтры.'
                    : 'Все ваши проекты завершены и находятся в Архиве, либо список пуст.'}
                </p>
                <div className="flex items-center justify-center gap-3 flex-wrap">
                  <button
                    onClick={() => setFilters({ search: '', status: 'all', category: 'all', priority: 'all', sortBy: 'deadline', sortOrder: 'asc' })}
                    className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-semibold transition-all cursor-pointer"
                  >
                    Сбросить фильтры
                  </button>
                  {archiveCount > 0 && (
                    <button
                      onClick={() => setCurrentTab('archive')}
                      className="px-4 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-all cursor-pointer"
                    >
                      Открыть Архив ({archiveCount})
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setEditingProject(null);
                      setIsFormModalOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-lg shadow-indigo-600/30"
                  >
                    <Plus className="w-4 h-4" />
                    Создать проект
                  </button>
                </div>
              </div>
            ) : viewMode === 'grid' ? (
              /* Grid View */
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProjects.map((project) => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    onOpenDetail={() => setSelectedProjectId(project.id)}
                    onQuickStatusChange={handleQuickStatusChange}
                  />
                ))}
              </div>
            ) : viewMode === 'kanban' ? (
              /* Kanban View */
              <KanbanBoard
                projects={filteredProjects}
                onOpenDetail={(p) => setSelectedProjectId(p.id)}
                onUpdateStatus={handleQuickStatusChange}
                onAddNewProject={() => {
                  setEditingProject(null);
                  setIsFormModalOpen(true);
                }}
              />
            ) : (
              /* Table View */
              <ProjectTableView
                projects={filteredProjects}
                onOpenDetail={(p) => setSelectedProjectId(p.id)}
                onUpdateStatus={handleQuickStatusChange}
              />
            )}
          </>
        )}


      </div>

      {/* Deep Drill-Down Detail Modal */}
      {currentSelectedProject && (
        <ProjectDetailModal
          project={currentSelectedProject}
          isOpen={!!currentSelectedProject}
          onClose={() => setSelectedProjectId(null)}
          onUpdateProject={handleUpdateProject}
          onDeleteProject={handleDeleteProject}
          onOpenEditModal={(p) => {
            setEditingProject(p);
            setIsFormModalOpen(true);
          }}
          onOpenAiSettings={() => setIsAiSettingsOpen(true)}
        />
      )}

      {/* Create / Edit Project Modal */}
      <ProjectFormModal
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false);
          setEditingProject(null);
          setPrefilledClientForProject(null);
          setPrefilledDealForProject(null);
        }}
        onSave={handleSaveProjectFromForm}
        initialProject={editingProject}
        existingClients={clients}
        prefilledClient={prefilledClientForProject}
        prefilledDeal={prefilledDealForProject}
        onOpenAiSettings={() => setIsAiSettingsOpen(true)}
      />

      {/* Create / Edit Deal Modal */}
      <DealFormModal
        isOpen={isDealModalOpen}
        onClose={() => {
          setIsDealModalOpen(false);
          setEditingDeal(null);
          setDealInitialStage(undefined);
          setDealPreselectedClientId(undefined);
        }}
        onSave={handleSaveDeal}
        clients={clients}
        dealToEdit={editingDeal}
        initialStage={dealInitialStage}
        preselectedClientId={dealPreselectedClientId}
        onRequestNewClient={() => handleOpenNewClient()}
      />

      {/* Create / Edit Client Modal */}
      <ClientFormModal
        isOpen={isClientModalOpen}
        onClose={() => {
          setIsClientModalOpen(false);
          setEditingClient(null);
          setClientInitialStage(undefined);
        }}
        onSave={handleSaveClient}
        clientToEdit={editingClient}
        clientDeals={editingClientDeals}
        initialStage={clientInitialStage}
        existingClients={clients}
      />

      {/* DeepSeek AI Settings Modal */}
      <AiSettingsModal
        isOpen={isAiSettingsOpen}
        onClose={() => setIsAiSettingsOpen(false)}
        onSaved={() => showToast('Настройки DeepSeek AI успешно сохранены!')}
      />

      {/* Server Sync Settings Modal */}
      <SyncSettingsModal
        isOpen={isSyncSettingsOpen}
        onClose={() => setIsSyncSettingsOpen(false)}
        onTokenChanged={() => setHasSyncToken(!!getSyncToken())}
        onPushToServer={async (tok) => {
          await pushSyncData(tok, { projects, clients, deals });
          showToast('Данные отправлены в SQLite на сервер!');
        }}
        onPullFromServer={async (tok) => {
          const data = await pullSyncData(tok);
          skipNextPushRef.current = true;
          if (Array.isArray(data.projects)) {
            setProjects(data.projects);
            saveProjects(data.projects);
          }
          if (Array.isArray(data.clients)) {
            setClients(data.clients);
            saveClients(data.clients);
          }
          if (Array.isArray(data.deals)) {
            setDeals(data.deals);
            saveDeals(data.deals);
          }
          showToast('Данные загружены с сервера!');
        }}
      />

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 glass-panel bg-slate-900/95 border border-indigo-500/40 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs font-semibold animate-bounce">
          <CheckCircle className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default App;
