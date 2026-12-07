import { useState, useEffect } from 'react';
import type { Client, Deal, PipelineStage } from '../types/client';
import {
  X,
  Briefcase,
  Users,
  DollarSign,
  Calendar,
  Tag,
  Layers,
  UserPlus,
  FileText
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
  const [clientId, setClientId] = useState('');
  const [title, setTitle] = useState('');
  const [stage, setStage] = useState<PipelineStage>('new_lead');
  const [value, setValue] = useState('');
  const [nextFollowUp, setNextFollowUp] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (dealToEdit) {
      setClientId(dealToEdit.clientId || '');
      setTitle(dealToEdit.title || '');
      setStage(dealToEdit.stage || 'new_lead');
      setValue(dealToEdit.value ? dealToEdit.value.toString() : '');
      setNextFollowUp(dealToEdit.nextFollowUp || '');
      setTagsInput((dealToEdit.tags || []).join(', '));
      setNotes(dealToEdit.notes || '');
    } else {
      setClientId(preselectedClientId || (clients[0]?.id ?? ''));
      setTitle('');
      setStage(initialStage || 'new_lead');
      setValue('');
      setNextFollowUp('');
      setTagsInput('');
      setNotes('');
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

    const dealData: Deal = {
      id: dealToEdit?.id || 'deal-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      clientId,
      title: title.trim(),
      stage,
      value: !isNaN(parsedValue) && parsedValue > 0 ? parsedValue : undefined,
      nextFollowUp: nextFollowUp || undefined,
      tags: tags.length > 0 ? tags : undefined,
      notes: notes.trim() || undefined,
      projectId: dealToEdit?.projectId,
      createdAt: dealToEdit?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onSave(dealData);
    onClose();
  };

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
                  ? 'Обновление параметров сделки и этапа воронки'
                  : 'Один лид может вестись по нескольким разным сделкам'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto custom-scrollbar flex-1">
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
                onChange={(e) => setClientId(e.target.value)}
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
            {selectedClient && (selectedClient.telegram || selectedClient.phone) && (
              <p className="text-[11px] text-slate-400 pl-1">
                Контакты: {[selectedClient.telegram, selectedClient.phone].filter(Boolean).join(' • ')}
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

          {/* Value & Follow-Up */}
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
                <Calendar className="w-3.5 h-3.5 text-rose-400" />
                <span>Следующее касание</span>
              </label>
              <input
                type="date"
                value={nextFollowUp}
                onChange={(e) => setNextFollowUp(e.target.value)}
                className="w-full glass-input px-3.5 py-2.5 rounded-xl text-xs text-white"
              />
            </div>
          </div>

          {/* Tags */}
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

          {/* Notes */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">Заметки по сделке</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Детали запроса, договорённости, ссылки на КП..."
              className="w-full glass-input px-3.5 py-2.5 rounded-xl text-xs text-white placeholder-slate-500 resize-none"
            />
          </div>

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
