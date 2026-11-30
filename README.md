# 🚀 Project Tracker — Glass Pro

[![React](https://img.shields.io/badge/React-19.2-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8.2-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Version](https://img.shields.io/badge/Version-1.4.0-indigo?style=for-the-badge)](CHANGELOG.md)

> Премиальный веб-дашборд в стиле **Glassmorphism** для управления проектами, дедлайнами, клиентами (Мини-CRM с воронкой продаж), задачами, финансами, встроенным **AI Copilot (DeepSeek / AI-Tunnel)** и модулем **RACI Соло-фреймворк**. Разработан для фрилансеров, разработчиков, соло-фаундеров и digital/AI-агентств.

---

## ✨ Ключевые возможности

### 💎 Футуристичный Glassmorphism UI
- Неоновые акцентные темы оформления (**Cyan**, **Purple**, **Emerald**, **Blue**, **Rose**, **Amber**, **Indigo**).
- Анимированное фоновое свечение (**Ambient Glow**) и полупрозрачные стеклянные панели с эффектом размытия (`backdrop-blur`).
- Полная адаптивность под любые устройства (мобильные телефоны, планшеты, широкоформатные мониторы).

### 📊 Режимы отображения и навигация
1. **👥 Воронка продаж и CRM Hub (первая вкладка по умолчанию)** — управление лидами и клиентами:
   - **Интерактивная Воронка (Sales Pipeline Kanban)** с этапами *Новый контакт ➔ Созвон / Бриф ➔ Переговоры / КП ➔ Счёт / Аванс ➔ Сделка закрыта (Запуск проекта)*.
   - **Drag-and-Drop** перемещение лидов и быстрые кнопки смены стадии.
   - Подсчет потенциального объема сделок (**Deal Value**) по каждой колонке воронки.
   - **Сетка клиентской базы** с расчетом LTV (Lifetime Value), напоминаниями о контактах (**Follow-up**), быстрым выбором клиента, компании и ЛПР из справочника (с поддержкой произвольного ввода), прямыми ссылками в **WhatsApp**, **MAX** и **Telegram** и запуском проектов в 1 клик (**«🚀 В проект»**).
2. **⚡ Активные проекты (Канбан, Сетка, Таблица)**:
   - **Канбан-доска 2.0 (Kanban View)** — интерактивный **Drag-and-Drop** перенос карточек между стадиями (*Бэклог ➔ В работе ➔ На проверке ➔ Ждёт оплаты ➔ Ждёт клиента / На паузе ➔ Завершено*).
   - **Колонка «Ждёт клиента»**: фиксация блокеров (сбор данных, созвон) без сжигания дедлайнов для параллельной работы над другими задачами.
   - **Сетка карточек (Grid View)** — информативные карточки проектов с прогресс-баром, дедлайнами, индикатором предоплаты и долга клиента.
   - **Таблица (Table View)** — компактный сортируемый список по всем параметрам (название, заказчик, дата сдачи, готовность, бюджет, полученная предоплата, долг).
3. **📦 Архив проектов (Archive View)** — изолированное хранилище завершенных и отмененных проектов с возможностью восстановления в 1 клик, очистки и раздельной финансовой аналитики.
4. **🛡️ RACI Соло-режим (Governance & QA для ИИ-агентств)** — операционная система разделения ролей для соло-фаундеров:
   - **Интерактивный чекер «3 Контрольных Вопроса перед действием»** со стоп-краном для защиты от несанкционированных массовых рассылок без письменного согласия клиента и пилота на 20–50 контактов.
   - **Интерактивная Матрица RACI** по 8 ключевым задачам с фильтрацией по ролям (`Founder`, `Product Owner`, `Engineer`, `Клиент-косметолог`) и опциональной колонкой Администратора клиники.
   - **4 Артефакта минимальной системы**: *Карточка клиента (Паспорт кампании)*, *Чек-лист запуска (QA & 152-ФЗ)*, *Журнал решений (Decision Log)* и *Еженедельный отчёт (Воронка возврата и выручки)* с копированием отчета для WhatsApp в 1 клик.

### 🤖 AI Copilot (DeepSeek & AI-Tunnel)
- **AI-Декомпозиция проекта (`Project Breakdown`)** — генерация структуры чек-листов задач, вех, оценки бюджета и графика платежей по описанию проекта.
- **Client Copilot** — генерация готовых статус-апдейтов, уведомлений о завершении этапа и напоминаний об оплате для отправки клиенту.
- **Risk Advisor** — AI-диагностика узких мест, дедлайнов, кассовых разрывов и оценка состояния проекта (health-score).
- **Поддержка провайдеров AI-Tunnel и DeepSeek Direct** (плюс Custom OpenAI-compatible URL): работа из РФ без VPN, проверка подключения, отображение баланса в рублях в реальном времени и выбор моделей (`deepseek-chat`, `deepseek-r1` / `deepseek-reasoner`, `gpt-4o-mini`).

### 💰 Финансовый трекер и управление предоплатой
- Учет общей суммы контракта, внесенного аванса и оставшегося долга клиента.
- **Быстрый расчет предоплаты в 1 клик**: `0%`, `30%`, `50%` (половина), `100%` (полная оплата) или произвольная сумма.
- Пошаговый график траншей и платежей с отметками о получении средств.
- Верхний аналитический блок денежного потока (**Cashflow rate**).

### 🏷️ Категории, статусы и приоритеты
- Поддерживаемые категории проектов:
  - 🎨 **Дизайн / UI/UX**
  - 🎬 **Мультимедиа**
  - 🌐 **Лендинг**
  - ⚡ **Веб-сервис**
  - 🤖 **Автоматизация / Бот**
  - 🏢 **Fullstack / CRM**
  - 📱 **Мобильное приложение**
  - 💼 **Консалтинг / Аудит**
- Статусы: `Бэклог`, `В работе`, `На проверке`, `Ждёт оплаты`, `Завершён`, `На паузе`, `Отменён`.
- Приоритеты с весовой сортировкой: `🟢 Низкий`, `🔵 Средний`, `🟡 Высокий`, `🔥 Срочно!`.

### 🎯 Детализация проекта (Drill-Down)
- **Чек-лист задач** с интерактивным конфетти-эффектом 🎉 при выполнении каждой задачи.
- **Ключевые вехи (Milestones)** с процентным прогрессом.
- **Ссылки и стенды** (Figma, GitHub, Staging / Live, Документация, Чаты).
- **Блокнот заметок и ТЗ** клиента.

### 💾 Сохранение, Бэкап и Восстановление
- Автоматическое сохранение проектов, CRM-клиентов, настроек AI и артефактов RACI в `LocalStorage` браузера.
- Экспорт базы проектов и CRM-клиентов в единый `JSON` файл.
- Импорт проектов и клиентов из `JSON` с валидацией данных и обратной совместимостью.
- Быстрый сброс к стартовым демонстрационным проектам и эталонным данным RACI.

---

## 🛠 Технологический стек

- **Frontend**: React 19, TypeScript
- **Сборщик**: Vite 8
- **Стилизация**: Tailwind CSS 4 (`@tailwindcss/vite`)
- **Иконки**: Lucide React
- **Анимации и эффекты**: Canvas Confetti, CSS Glassmorphism
- **Линтер**: Oxlint

---

## 🚀 Быстрый старт

### Предварительные требования
- Node.js 18+ (рекомендуется Node.js 20+)
- npm, pnpm или yarn

### Установка и запуск

1. **Клонируйте репозиторий**:
   ```bash
   git clone https://github.com/vsanyanov-ux/project-tracker.git
   cd project-tracker
   ```

2. **Установите зависимости**:
   ```bash
   npm install
   ```

3. **Запустите сервер разработки**:
   ```bash
   npm run dev
   ```
   Приложение откроется по адресу [http://localhost:5173](http://localhost:5173).

4. **Сборка для продакшена**:
   ```bash
   npm run build
   ```

---

## 🐳 Деплой на VPS (Docker)

Проект собирается в статический бандл и раздаётся через Nginx в Docker-контейнере. Бэкенд не требуется — данные хранятся в `localStorage` браузера.

### Требования
- VPS с Linux (Ubuntu 22.04+ / Debian 12+), от 1 ГБ RAM
- Свободный порт 80
- Git на сервере

### Первичное развертывание

```bash
ssh root@<IP-сервера>
apt update && apt install -y git
git clone https://github.com/vsanyanov-ux/project-tracker.git /opt/project-tracker
cd /opt/project-tracker
bash scripts/deploy.sh
```

Скрипт [`scripts/deploy.sh`](scripts/deploy.sh) установит Docker (если его нет), соберёт образ и запустит контейнер. После завершения приложение доступно по адресу `http://<IP-сервера>`.

### Обновление версии

```bash
cd /opt/project-tracker
bash scripts/deploy.sh   # git pull + пересборка + перезапуск
```

Или вручную:

```bash
git pull --ff-only && docker compose up -d --build
```

### Полезные команды

```bash
docker compose ps                  # статус контейнера и healthcheck
docker compose logs -f --tail=100  # логи Nginx
docker compose down                # остановка
docker compose up -d --build       # запуск после изменений
```

### Firewall

```bash
ufw allow 22/tcp
ufw allow 80/tcp
ufw enable
```

### Публикация на сервере с уже занятым портом 80

Если на VPS уже работает хостовый nginx (другие сайты), контейнер публикуется только на localhost:

```bash
# /opt/project-tracker/.env
APP_BIND=127.0.0.1:8090
```

Затем добавляется отдельный vhost из [`deploy/nginx-vhost.conf`](deploy/nginx-vhost.conf):

```bash
sudo cp deploy/nginx-vhost.conf /etc/nginx/sites-available/project-tracker
sudo ln -sf /etc/nginx/sites-available/project-tracker /etc/nginx/sites-enabled/project-tracker
sudo nginx -t && sudo systemctl reload nginx
```

Серверный блок проксирует `http://127.0.0.1:8090` и не затрагивает существующие сайты. Для доступа без собственного домена удобно использовать wildcard-DNS `nip.io`: `tracker.<IP-сервера>.nip.io`.

### Замечания

- Порт публикации задаётся переменной `APP_BIND` (по умолчанию `80`). Если 80 занят другим сервисом, создайте на сервере файл `.env`:

  ```bash
  APP_BIND=127.0.0.1:8090
  ```

  и опубликуйте контейнер через хостовый nginx:

  ```nginx
  server {
      listen 80;
      server_name tracker.example.com;

      location / {
          proxy_pass http://127.0.0.1:8090;
          proxy_set_header Host $host;
          proxy_set_header X-Real-IP $remote_addr;
          proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
          proxy_set_header X-Forwarded-Proto $scheme;
      }
  }
  ```

  Файл `.env` хранится только на сервере и не попадает в Docker-образ.
- AI-запросы выполняются из браузера напрямую к провайдеру. Если провайдер не отдаёт CORS-заголовки, добавьте в [`nginx.conf`](nginx.conf) прокси-локации `/api/deepseek` и `/api/aitunnel` и укажите в настройках AI относительный `baseUrl`.
- Данные пользователей хранятся в браузере (`localStorage`), поэтому при смене домена их нужно перенести через экспорт/импорт JSON.

---

## 📁 Структура проекта

```
project-tracker/
├── public/                  # Статические ресурсы (иконки, favicon)
├── src/
│   ├── assets/              # Медиа и изображения
│   ├── components/          # React-компоненты
│   │   ├── raci/                    # Модуль Соло-Фреймворка RACI
│   │   │   ├── ArtifactChecklist.tsx    # Чек-лист запуска (QA & 152-ФЗ)
│   │   │   ├── ArtifactClientCard.tsx   # Паспорт кампании реактивации
│   │   │   ├── ArtifactDecisionLog.tsx  # Журнал решений (Decision Log)
│   │   │   ├── ArtifactWeeklyReport.tsx # Еженедельный отчёт и воронка выручки
│   │   │   ├── RaciDashboard.tsx        # Главная панель RACI Соло-режима
│   │   │   ├── RaciMatrixTable.tsx      # Интерактивная матрица ответственности
│   │   │   └── ThreeQuestionsWidget.tsx # Виджет «3 контрольных вопроса»
│   │   ├── AiSettingsModal.tsx      # Настройки AI-провайдеров (AI-Tunnel / DeepSeek)
│   │   ├── ArchiveView.tsx          # Архив завершенных и отмененных проектов
│   │   ├── BackgroundGlow.tsx       # Неоновый анимированный фон
│   │   ├── ClientFormModal.tsx      # Создание и редактирование карточки клиента
│   │   ├── ClientPhoneContact.tsx   # Виджет быстрой связи (Телефон / WhatsApp / MAX)
│   │   ├── CrmPipelineBoard.tsx     # Канбан-воронка продаж CRM
│   │   ├── CrmView.tsx              # Хаб CRM: воронка, сетка клиентов, аналитика LTV
│   │   ├── FinancialSummary.tsx     # Верхняя панель метрик и Cashflow
│   │   ├── Header.tsx               # Шапка, вкладки, поиск, переключатель видов и фильтры
│   │   ├── KanbanBoard.tsx          # Канбан-доска проектов
│   │   ├── MessengerIcons.tsx       # Иконки мессенджеров (Telegram, WhatsApp, MAX)
│   │   ├── ProjectCard.tsx          # Карточка проекта в сетке
│   │   ├── ProjectDetailModal.tsx   # Модальное окно деталей, AI Copilot и Risk Advisor
│   │   ├── ProjectFormModal.tsx     # Создание/редактирование проекта и AI-декомпозиция
│   │   └── ProjectTableView.tsx     # Табличный вид с сортировкой
│   ├── data/
│   │   └── initialProjects.ts       # Стартовые демо-проекты (включая AI Admin RACI)
│   ├── services/
│   │   └── deepseek.ts              # Клиент API для AI-Tunnel, DeepSeek Direct и Custom URL
│   ├── types/
│   │   ├── ai.ts                    # Типы для AI Copilot и провайдеров
│   │   ├── client.ts                # Типы CRM-клиентов и воронки продаж
│   │   ├── project.ts               # TypeScript типы проектов, вкладок и фильтров
│   │   └── raci.ts                  # Типы RACI-матрицы и артефактов
│   ├── utils/
│   │   ├── clientStorage.ts         # Хранилище и синхронизация CRM-клиентов
│   │   ├── formatters.ts            # Форматирование валют, дат и расчёт метрик
│   │   ├── messenger.ts             # Генерация ссылок для Telegram, WhatsApp и MAX
│   │   ├── raciStorage.ts           # Эталоны и LocalStorage-хранилище RACI
│   │   └── storage.ts               # LocalStorage, импорт и экспорт JSON (проекты + CRM)
│   ├── App.tsx              # Главный компонент приложения
│   ├── main.tsx             # Точка входа
│   └── index.css            # Стили Tailwind CSS и стеклянные эффекты
├── CHANGELOG.md             # История изменений версий
├── Dockerfile               # Multi-stage сборка (Node 22) + Nginx
├── docker-compose.yml       # Запуск контейнера (порт настраивается через APP_BIND)
├── nginx.conf               # SPA-fallback, gzip и кэширование статики
├── deploy/
│   └── nginx-vhost.conf     # Vhost хостового nginx для публикации контейнера
├── scripts/
│   └── deploy.sh            # Автоматический деплой и обновление на VPS
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 📄 Лицензия

Распространяется под лицензией MIT.
