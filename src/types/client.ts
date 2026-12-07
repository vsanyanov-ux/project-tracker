export type ClientStatus = 'lead' | 'active' | 'regular' | 'vip' | 'dormant';

export type PipelineStage = 
  | 'new_lead'         // Новый контакт
  | 'contact_call'     // Квалификация / Созвон
  | 'negotiation'      // Переговоры / КП
  | 'awaiting_payment' // Счёт / Ожидает аванс
  | 'deal_won'         // Успешно закрыта (Победа)
  | 'deal_lost';       // Отказ / Архив

export interface Client {
  id: string;
  name: string;
  company?: string;
  contactPerson?: string;
  telegram?: string;
  phone?: string;
  whatsapp?: string;
  max?: string;
  email?: string;
  website?: string;
  status: ClientStatus;
  pipelineStage?: PipelineStage;
  dealValue?: number; // Потенциальный бюджет сделки в рублях
  notes?: string;
  tags?: string[];
  nextFollowUp?: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
}

export type FollowUpChannel =
  | 'max'
  | 'telegram'
  | 'call'
  | 'whatsapp'
  | 'meeting'
  | 'email'
  | 'other';

export interface DealFollowUp {
  id: string;
  date: string; // YYYY-MM-DD
  channel: FollowUpChannel;
  summary: string;
  createdAt: string;
}

export interface Deal {
  id: string;
  clientId: string;
  title: string;
  stage: PipelineStage;
  value?: number; // Бюджет сделки в рублях
  nextFollowUp?: string; // YYYY-MM-DD
  nextFollowUpAction?: string; // Что нужно сделать на следующем касании
  followUps?: DealFollowUp[]; // Хронология касаний по сделке
  notes?: string;
  tags?: string[];
  projectId?: string; // Связь с проектом, если сделка переведена в работу
  createdAt: string;
  updatedAt: string;
}

export interface ClientStats {
  totalProjectsCount: number;
  activeProjectsCount: number;
  completedProjectsCount: number;
  totalRevenueLtv: number; // Общая сумма оплаченных счетов
  totalContractValue: number; // Общая сумма всех контрактов
  pendingDebt: number; // Ожидает оплаты
  lastActivityDate?: string;
  isFollowUpDue: boolean;
}

export type ClientSortBy = 'ltv' | 'projects' | 'name' | 'followUp' | 'updatedAt';
