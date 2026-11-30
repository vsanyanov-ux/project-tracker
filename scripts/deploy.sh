#!/bin/bash
# Развертывание Project Tracker на VPS.
# Использование: bash scripts/deploy.sh
# Требования: Linux, root или пользователь с доступом к Docker, curl, git.
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$APP_DIR"

echo "🚀 [Project Tracker] Запуск развертывания на VPS..."
echo "📁 Каталог проекта: $APP_DIR"

# 1. Обновление кода из Git (если это git-репозиторий с remote)
if [ -d .git ] && command -v git >/dev/null 2>&1 && [ -n "$(git remote)" ]; then
    echo "🔄 Получение последних изменений из Git..."
    git fetch --all --prune
    if ! git pull --ff-only; then
        echo "⚠️ Не удалось обновить код (возможно, есть локальные изменения). Продолжаем с текущей версией."
    fi
fi

# 2. Проверка и установка Docker
if ! command -v docker >/dev/null 2>&1; then
    echo "⚠️ Docker не найден. Устанавливаем Docker..."
    curl -fsSL https://get.docker.com | sh
    systemctl enable --now docker 2>/dev/null || true
fi

if ! docker info >/dev/null 2>&1; then
    echo "❌ Docker daemon недоступен. Запустите: sudo systemctl start docker (или добавьте пользователя в группу docker)."
    exit 1
fi

# 3. Определение команды Docker Compose
if docker compose version >/dev/null 2>&1; then
    COMPOSE="docker compose"
elif command -v docker-compose >/dev/null 2>&1; then
    COMPOSE="docker-compose"
else
    echo "❌ Docker Compose не найден. Установите плагин: apt install docker-compose-plugin"
    exit 1
fi

# 4. Сборка и запуск контейнера
echo "📦 Сборка и запуск контейнера..."
$COMPOSE down --remove-orphans || true
$COMPOSE up -d --build

# 5. Проверка состояния
# Адрес публикации берётся из APP_BIND (.env) или по умолчанию 80.
APP_BIND="$(grep -E '^APP_BIND=' .env 2>/dev/null | tail -n 1 | cut -d= -f2- | tr -d '"' || true)"
APP_BIND="${APP_BIND:-80}"
HEALTH_PORT="${APP_BIND##*:}"
HEALTH_HOST="${APP_BIND%%:*}"
[ "$HEALTH_HOST" = "$APP_BIND" ] && HEALTH_HOST="0.0.0.0"
case "$HEALTH_HOST" in
    0.0.0.0|""|"*") HEALTH_HOST="127.0.0.1" ;;
esac
HEALTH_URL="http://$HEALTH_HOST:$HEALTH_PORT/"

echo "⏳ Ожидание запуска контейнера ($HEALTH_URL)..."
for _ in $(seq 1 30); do
    if curl -fsS -o /dev/null "$HEALTH_URL" 2>/dev/null; then
        SERVER_IP="$(curl -4 -fsS --max-time 5 https://ifconfig.me 2>/dev/null || echo '<IP-сервера>')"
        echo "✨ Успешно! Локально приложение отвечает на $HEALTH_URL"
        echo "🌍 Внешний IP сервера: $SERVER_IP (порт публикации: $HEALTH_PORT)"
        $COMPOSE ps
        exit 0
    fi
    sleep 1
done

echo "❌ Контейнер запущен, но HTTP-проверка не прошла. Последние логи:"
$COMPOSE logs --tail=50
exit 1
