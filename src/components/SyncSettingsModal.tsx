import React, { useState } from 'react';
import {
  X,
  Database,
  Key,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  UploadCloud,
  DownloadCloud,
  Trash2
} from 'lucide-react';
import {
  getSyncToken,
  setSyncToken,
  getLastSyncAt,
  testSyncConnection
} from '../services/syncApi';

interface SyncSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPushToServer: (token: string) => Promise<void>;
  onPullFromServer: (token: string) => Promise<void>;
  onTokenChanged?: () => void;
}

export const SyncSettingsModal: React.FC<SyncSettingsModalProps> = ({
  isOpen,
  onClose,
  onPushToServer,
  onPullFromServer,
  onTokenChanged
}) => {
  const [token, setToken] = useState(() => getSyncToken());
  const [showToken, setShowToken] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [status, setStatus] = useState<{ success: boolean; message: string } | null>(null);
  const lastSyncAt = getLastSyncAt();

  if (!isOpen) return null;

  const handleSave = () => {
    setSyncToken(token);
    if (onTokenChanged) onTokenChanged();
    onClose();
  };

  const handleTest = async () => {
    setIsBusy(true);
    setStatus(null);
    const res = await testSyncConnection(token);
    setStatus({ success: res.ok, message: res.message });
    setIsBusy(false);
  };

  const handlePush = async () => {
    setIsBusy(true);
    setStatus(null);
    try {
      setSyncToken(token);
      if (onTokenChanged) onTokenChanged();
      await onPushToServer(token);
      setStatus({ success: true, message: 'Локальные данные успешно отправлены в SQLite на сервер!' });
    } catch (err) {
      setStatus({ success: false, message: err instanceof Error ? err.message : 'Ошибка отправки' });
    } finally {
      setIsBusy(false);
    }
  };

  const handlePull = async () => {
    setIsBusy(true);
    setStatus(null);
    try {
      setSyncToken(token);
      if (onTokenChanged) onTokenChanged();
      await onPullFromServer(token);
      setStatus({ success: true, message: 'Данные с сервера успешно загружены!' });
    } catch (err) {
      setStatus({ success: false, message: err instanceof Error ? err.message : 'Ошибка загрузки' });
    } finally {
      setIsBusy(false);
    }
  };

  const handleClear = () => {
    setSyncToken('');
    setToken('');
    setStatus({ success: true, message: 'Токен удалён. Работает только локальный режим (localStorage).' });
    if (onTokenChanged) onTokenChanged();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
      <div className="glass-panel w-full max-w-lg rounded-2xl border border-white/15 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-white/5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center">
              <Database className="w-5 h-5 text-cyan-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white leading-tight">Синхронизация с сервером (SQLite + MCP)</h2>
              <p className="text-xs text-slate-400">Общая база для браузера и AI-агента Antigravity</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5 text-cyan-400" />
              API Bearer-токен (TRACKER_API_TOKEN из .env)
            </label>
            <div className="relative">
              <input
                type={showToken ? 'text' : 'password'}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Вставьте TRACKER_API_TOKEN..."
                className="w-full glass-input pr-10 py-2.5 px-3 rounded-xl text-sm"
              />
              <button
                type="button"
                onClick={() => setShowToken(!showToken)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {lastSyncAt && (
              <p className="text-[11px] text-slate-400 mt-1.5">
                Последняя синхронизация: {new Date(lastSyncAt).toLocaleString('ru-RU')}
              </p>
            )}
          </div>

          {status && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                status.success
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              }`}
            >
              {status.success ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
              <span>{status.message}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              disabled={isBusy}
              onClick={handlePush}
              className="px-3.5 py-2.5 rounded-xl bg-indigo-600/80 hover:bg-indigo-600 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
              Отправить на сервер (Push)
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={handlePull}
              className="px-3.5 py-2.5 rounded-xl bg-cyan-600/80 hover:bg-cyan-600 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <DownloadCloud className="w-4 h-4" />}
              Загрузить с сервера (Pull)
            </button>
          </div>
        </div>

        <div className="px-6 py-4 bg-white/5 border-t border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={handleTest}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-slate-200 transition-all"
            >
              Проверить связь
            </button>
            {token && (
              <button
                type="button"
                onClick={handleClear}
                className="p-2 rounded-xl text-rose-400 hover:bg-rose-500/15 transition-all"
                title="Удалить токен"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white"
            >
              Закрыть
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white text-xs font-bold shadow-lg"
            >
              Сохранить токен
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
