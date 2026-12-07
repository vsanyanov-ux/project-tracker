import { useState, useEffect } from 'react';
import type {
  Client,
  Deal,
  DealFollowUp,
  FollowUpChannel,
  PipelineStage
} from '../types/client';
import {
  FOLLOW_UP_CHANNELS,
  addDaysLocalIso,
  getFollowUpChannelMeta,
  getLocalIsoDate,
  sortFollowUpsDesc
} from '../utils/clientStorage';
import { formatDate } from '../utils/formatters';
import {
  X,
  Briefcase,
  Users,
  DollarSign,
  Calendar,
  Tag,
  Layers,
  UserPlus,
  FileText,
  History,
  Plus,
  Trash2,
  ArrowRight,
  Clock
} from 'lucide-react';

interface DealFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (deal: Deal) => void;
  clients: Client[];
  dealToEdit?: Deal | null;
  initialStage?: PipelineStage;
  preselectedClientId?: string;
  onRequestNewClient?: () => void;
}

const PIPELINE_STAGE_CONFIG: { value: PipelineStage; label: string; icon: string }[] = [
  { value: 'new_lead', label: 'Новый контакт', icon: '📥' },
  { value: 'contact_call', label: 'Созвон / Бриф', icon: '📞' },
  { value: 'negotiation', label: 'Переговоры / КП', icon: '🤝' },
  { value: 'awaiting_payment', label: 'Счёт / Предоплата', icon: '💳' },
  { value: 'deal_won', label: 'Успешно закрыта', icon: '🏆' },
  { value: 'deal_lost', label: 'Отказ / Архив', icon: '❌' },
];

type DealModalTab = 'details' | 'followups';

const QUICK_DATE_PRESETS: { label: string; days: number }[] = [
  { label: 'Сегодня', days: 0 },
  { label: 'Завтра', days: 1 },
  { label: '+3 дня', days: 3 },
  { label: '+7 дней', days: 7 },
];

const inferDefaultChannel = (client?: Client): FollowUpChannel => {
  if (client?.max) return 'max';
  if (client?.telegram) return 'telegram';
  if (client?.whatsapp) return 'whatsapp';
  if (client?.phone) return 'call';
  return 'telegram';
};

export function DealFormModal({
  isOpen,
  onClose,
  onSave,
  clients,
  dealToEdit,
  initialStage,
  preselectedClientId,
  onRequestNewClient,
}: DealFormModalProps) {
  const [activeTab, setActiveTab] = useState<DealModalTab>('details');
  const [clientId, setClientId] = useState('');
  const [title, setTitle] = useState('');
  const [stage, setStage] = useState<PipelineStage>('new_lead');
  const [value, setValue] = useState('');
  const [nextFollowUp, setNextFollowUp] = useState('');
  const [nextFollowUpAction, setNextFollowUpAction] = useState('');
  const [followUps, setFollowUps] = useState<DealFollowUp[]>([]);
  const [tagsInput, setTagsInput] = useState('');
  const [notes, setNotes] = useState('');

  // Quick add follow-up draft state
  const [fuDate, setFuDate] = useState(getLocalIsoDate());
  const [fuChannel, setFuChannel] = useState<FollowUpChannel>('max');
  const [fuSummary, setFuSummary] = useState('');
  const [fuShiftDays, setFuShiftDays] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('details');
    setFuDate(getLocalIsoDate());
    setFuSummary('');
    setFuShiftDays(null);

    if (dealToEdit) {
      const targetClient = clients.find((c) => c.id === dealToEdit.clientId);
      setClientId(dealToEdit.clientId || '');
      setTitle(dealToEdit.title || '');
      setStage(dealToEdit.stage || 'new_lead');
      setValue(dealToEdit.value ? dealToEdit.value.toString() : '');
      setNextFollowUp(dealToEdit.nextFollowUp || '');
      setNextFollowUpAction(dealToEdit.nextFollowUpAction || '');
      setFollowUps(sortFollowUpsDesc(dealToEdit.followUps));
      setTagsInput((dealToEdit.tags || []).join(', '));
      setNotes(dealToEdit.notes || '');
      setFuChannel(inferDefaultChannel(targetClient));
    } else {
      const initialClientId = preselectedClientId || (clients[0]?.id ?? '');
      const targetClient = clients.find((c) => c.id === initialClientId);
      setClientId(initialClientId);
      setTitle('');
      setStage(initialStage || 'new_lead');
      setValue('');
      setNextFollowUp('');
      setNextFollowUpAction('');
      setFollowUps([]);
      setTagsInput('');
      setNotes('');
      setFuChannel(inferDefaultChannel(targetClient));
    }
  }, [isOpen, dealToEdit, initialStage, preselectedClientId, clients]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const selectedClient = clients.find((c) => c.id === clientId);
  const todayIso = getLocalIsoDate();
  const isFollowUpDue = Boolean(nextFollowUp && nextFollowUp <= todayIso);

  const createFollowUpEntry = (summaryText: string): DealFollowUp => ({
    id: 'fu-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    date: fuDate || todayIso,
    channel: fuChannel,
    summary: summaryText.trim(),
    createdAt: new Date().toISOString(),
  });

  const handleAddFollowUp = () => {
    const trimmed = fuSummary.trim();
    if (!trimmed) return;

    const entry = createFollowUpEntry(trimmed);
    setFollowUps((prev) => sortFollowUpsDesc([entry, ...prev]));
    setFuSummary('');

    if (fuShiftDays !== null) {
      setNextFollowUp(addDaysLocalIso(fuShiftDays));
      setFuShiftDays(null);
    }
  };

  const handleDeleteFollowUp = (id: string) => {
    setFollowUps((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId) {
      alert('Пожалуйста, выберите лида / клиента для сделки.');
      return;
    }
    if (!title.trim()) {
      alert('Пожалуйста, укажите название сделки.');
      return;
    }

    const parsedValue = parseFloat(value.replace(/\s+/g, ''));
    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    // Keep an unsubmitted follow-up draft if the user typed it and clicked "Сохранить сделку"
    let finalFollowUps = followUps;
    let finalNextFollowUp = nextFollowUp;
    if (fuSummary.trim()) {
      finalFollowUps = sortFollowUpsDesc([createFollowUpEntry(fuSummary), ...followUps]);
      if (fuShiftDays !== null) {
        finalNextFollowUp = addDaysLocalIso(fuShiftDays);
      }
    }

    const dealData: Deal = {
      id: dealToEdit?.id || 'deal-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      clientId,
      title: title.trim(),
      stage,
      value: !isNaN(parsedValue) && parsedValue > 0 ? parsedValue : undefined,
      nextFollowUp: finalNextFollowUp || undefined,
      nextFollowUpAction: nextFollowUpAction.trim() || undefined,
      followUps: finalFollowUps.length > 0 ? finalFollowUps : undefined,
      tags: tags.length > 0 ? tags : undefined,
      notes: notes.trim() || undefined,
      projectId: dealToEdit?.projectId,
      createdAt: dealToEdit?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onSave(dealData);
    onClose();
  };

  const renderNextFollowUpPlanner = (compact: boolean) => (
    <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-rose-400" />
          <span>Следующее касание</span>
        </label>
        <div className="flex items-center gap-1 flex-wrap">
          {QUICK_DATE_PRESETS.map((preset) => {
            const target = addDaysLocalIso(preset.days);
            const active = nextFollowUp === target;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => setNextFollowUp(target)}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${
                  active
                    ? 'bg-indigo-600/30 border-indigo-400 text-white'
                    : 'bg-white/5 border-white/10 text-slate-400 hover:text-white hover:bg-white/10'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
          {nextFollowUp && (
            <button
              type="button"
              onClick={() => setNextFollowUp('')}
              className="px-1.5 py-0.5 rounded-lg text-[10px] text-slate-400 hover:text-rose-300 bg-white/5 hover:bg-rose-500/15 transition-colors cursor-pointer"
              title="Очистить дату"
            >
              ×
            </button>
          )}
        </div>
      </div>

      <div className={compact ? 'grid grid-cols-1 sm:grid-cols-[155px_1fr] gap-2.5' : 'space-y-2.5'}>
        <input
          type="date"
          value={nextFollowUp}
          onChange={(e) => setNextFollowUp(e.target.value)}
          className="w-full glass-input px-3 py-2 rounded-xl text-xs text-white"
        />
        <input
          type="text"
          value={nextFollowUpAction}
          onChange={(e) => setNextFollowUpAction(e.target.value)}
          placeholder="Что сделать? Например: Уточнить по КП Алисы"
          className="w-full glass-input px-3 py-2 rounded-xl text-xs text-white placeholder-slate-500"
        />
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto bg-black/70 backdrop-blur-md animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl bg-slate-900/95 border border-white/10 rounded-3xl shadow-2xl overflow-hidden glass-panel my-8 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/10 bg-slate-950/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-500 to-cyan-400 p-[1.5px] shadow-lg shadow-indigo-500/20">
              <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center text-cyan-400">
                <Briefcase className="w-5 h-5" />
              </div>
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight">
                {dealToEdit ? 'Редактирование сделки' : 'Новая сделка в воронке'}
              </h2>
              <p className="text-xs text-slate-400">
                {dealToEdit
                  ? 'Параметры сделки, следующий шаг и история касаний'
                  : 'Один лид может вестись по нескольким разным сделкам'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 pb-2 border-b border-white/10 bg-slate-950/25 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('details')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border ${
              activeTab === 'details'
                ? 'bg-indigo-600/25 border-indigo-400/60 text-white shadow-sm'
                : 'bg-transparent border-transparent text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-cyan-400" />
            <span>Параметры сделки</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('followups')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border ${
              activeTab === 'followups'
                ? 'bg-indigo-600/25 border-indigo-400/60 text-white shadow-sm'
                : 'bg-transparent border-transparent text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <History className="w-3.5 h-3.5 text-indigo-400" />
            <span>Follow-up&apos;ы</span>
            <span className="px-1.5 py-0.5 rounded-md bg-white/10 text-[10px] font-bold text-slate-200">
              {followUps.length}
            </span>
            {isFollowUpDue && (
              <span
                className="w-2 h-2 rounded-full bg-rose-400 animate-pulse"
                title="Касание запланировано на сегодня или просрочено"
              />
            )}
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto custom-scrollbar flex-1">
          {activeTab === 'details' ? (
            <>
              {/* Client / Lead selector */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Лид / Клиент *</span>
                  </label>
                  {onRequestNewClient && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onRequestNewClient();
                      }}
                      className="text-[11px] text-cyan-400 hover:text-cyan-300 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <UserPlus className="w-3 h-3" />
                      <span>Создать нового лида</span>
                    </button>
                  )}
                </div>

                {clients.length === 0 ? (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
                    Сначала добавьте хотя бы одного клиента/лида в базу CRM.
                  </div>
                ) : (
                  <select
                    value={clientId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setClientId(nextId);
                      const target = clients.find((c) => c.id === nextId);
                      if (target) setFuChannel(inferDefaultChannel(target));
                    }}
                    required
                    className="w-full glass-input px-3.5 py-2.5 rounded-xl text-xs text-white bg-slate-900/90 border-white/10 cursor-pointer"
                  >
                    <option value="" className="bg-slate-900 text-slate-400">
                      -- Выберите лида / клиента --
                    </option>
                    {clients.map((c) => {
                      const extra = [c.company, c.contactPerson ? `ЛПР: ${c.contactPerson}` : '']
                        .filter(Boolean)
                        .join(' • ');
                      return (
                        <option key={c.id} value={c.id} className="bg-slate-900 text-white">
                          {c.name} {extra ? `(${extra})` : ''}
                        </option>
                      );
                    })}
                  </select>
                )}
                {selectedClient && (selectedClient.telegram || selectedClient.phone || selectedClient.max) && (
                  <p className="text-[11px] text-slate-400 pl-1">
                    Контакты:{' '}
                    {[
                      selectedClient.telegram,
                      selectedClient.max ? `MAX: ${selectedClient.max}` : '',
                      selectedClient.phone,
                    ]
                      .filter(Boolean)
                      .join(' • ')}
                  </p>
                )}
              </div>

              {/* Deal Title */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Название сделки *</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Например: Разработка сайта, Внедрение AI-бота, Поддержка..."
                  required
                  autoFocus
                  className="w-full glass-input px-3.5 py-2.5 rounded-xl text-sm text-white placeholder-slate-500"
                />
              </div>

              {/* Pipeline Stage */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-purple-400" />
                  <span>Этап воронки</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PIPELINE_STAGE_CONFIG.map((st) => {
                    const active = stage === st.value;
                    return (
                      <button
                        key={st.value}
                        type="button"
                        onClick={() => setStage(st.value)}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold border flex items-center gap-2 transition-all cursor-pointer text-left ${
                          active
                            ? 'bg-indigo-600/25 border-indigo-400 text-white shadow-md shadow-indigo-500/15'
                            : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white hover:bg-white/[0.07]'
                        }`}
                      >
                        <span className="shrink-0">{st.icon}</span>
                        <span className="truncate">{st.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Value & Tags */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Бюджет сделки (₽)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder="150000"
                    className="w-full glass-input px-3.5 py-2.5 rounded-xl text-xs text-white placeholder-slate-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-amber-400" />
                    <span>Теги (через запятую)</span>
                  </label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="лендинг, срочно, аванс"
                    className="w-full glass-input px-3.5 py-2.5 rounded-xl text-xs text-white placeholder-slate-500"
                  />
                </div>
              </div>

              {/* Next Follow-up Date + Action */}
              {renderNextFollowUpPlanner(true)}

              {/* Notes (Deal Context) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300">Заметки и контекст сделки</label>
                  <button
                    type="button"
                    onClick={() => setActiveTab('followups')}
                    className="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <span>Касания ({followUps.length})</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Вводные по клиенту, запрос, ссылки на КП или ТЗ..."
                  className="w-full glass-input px-3.5 py-2.5 rounded-xl text-xs text-white placeholder-slate-500 resize-none"
                />
              </div>
            </>
          ) : (
            <div className="space-y-4">
              {/* Next step planner */}
              {renderNextFollowUpPlanner(true)}

              {/* Add new follow-up card */}
              <div className="p-4 rounded-2xl bg-indigo-500/[0.06] border border-indigo-500/25 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Зафиксировать касание</span>
                  </span>
                  <input
                    type="date"
                    value={fuDate}
                    onChange={(e) => setFuDate(e.target.value)}
                    className="glass-input px-2.5 py-1 rounded-lg text-[11px] text-white"
                  />
                </div>

                {/* Channel selector */}
                <div className="flex flex-wrap gap-1.5">
                  {FOLLOW_UP_CHANNELS.map((ch) => {
                    const active = fuChannel === ch.value;
                    return (
                      <button
                        key={ch.value}
                        type="button"
                        onClick={() => setFuChannel(ch.value)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                          active
                            ? ch.badgeClass + ' ring-1 ring-white/25'
                            : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white hover:bg-white/[0.07]'
                        }`}
                      >
                        {ch.label}
                      </button>
                    );
                  })}
                </div>

                <textarea
                  rows={2}
                  value={fuSummary}
                  onChange={(e) => setFuSummary(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      handleAddFollowUp();
                    }
                  }}
                  placeholder="Что сделали / о чём договорились? Например: Отправил предложение об Алисе в MAX"
                  className="w-full glass-input px-3.5 py-2.5 rounded-xl text-xs text-white placeholder-slate-500 resize-none"
                />

                <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="text-[10px] text-slate-400 mr-1 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-500" />
                      Следующее:
                    </span>
                    {[
                      { label: 'Завтра', days: 1 },
                      { label: '+3 дн', days: 3 },
                      { label: '+7 дн', days: 7 },
                    ].map((opt) => {
                      const active = fuShiftDays === opt.days;
                      return (
                        <button
                          key={opt.days}
                          type="button"
                          onClick={() => setFuShiftDays(active ? null : opt.days)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${
                            active
                              ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                              : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={handleAddFollowUp}
                    disabled={!fuSummary.trim()}
                    className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Добавить</span>
                  </button>
                </div>
              </div>

              {/* Timeline list */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">
                    История касаний ({followUps.length})
                  </span>
                  {followUps.length > 0 && (
                    <span className="text-[10px] text-slate-500">Сначала новые</span>
                  )}
                </div>

                {followUps.length === 0 ? (
                  <div className="p-6 rounded-2xl border border-dashed border-white/10 text-center space-y-1">
                    <p className="text-xs font-medium text-slate-400">Касаний пока нет</p>
                    <p className="text-[11px] text-slate-500">
                      Фиксируйте звонки, сообщения в MAX/Telegram и отправленные КП выше — так история всегда будет под рукой.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                    {followUps.map((item) => {
                      const chMeta = getFollowUpChannelMeta(item.channel);
                      return (
                        <div
                          key={item.id}
                          className="group p-3 rounded-xl bg-white/[0.03] border border-white/10 hover:border-white/20 transition-colors flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1.5 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${chMeta.badgeClass}`}
                              >
                                {chMeta.label}
                              </span>
                              <span className="text-[11px] font-mono text-slate-400">
                                {formatDate(item.date)}
                              </span>
                            </div>
                            <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
                              {item.summary}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteFollowUp(item.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/15 opacity-60 group-hover:opacity-100 transition-all cursor-pointer shrink-0"
                            title="Удалить запись"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold transition-all cursor-pointer"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={clients.length === 0}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 disabled:opacity-50 text-white text-xs font-bold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
            >
              {dealToEdit ? 'Сохранить сделку' : 'Создать сделку'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
