#!/usr/bin/env bash
# Sobe o sistema EMTEC numa maquina Ubuntu limpa
set -e
cd "$(dirname "$0")"

if ! command -v docker >/dev/null; then
    echo ">> Instalando Docker..."
    curl -fsSL https://get.docker.com | sudo sh
fi

if [ ! -f .env ]; then
    echo ">> Gerando segredo JWT..."
    echo "JWT_SECRET=$(openssl rand -hex 32)" > .env
fi

echo ">> Construindo e subindo containers..."
sudo docker compose up -d --build

if [ "$1" = "--seed" ]; then
    echo ">> Populando o banco..."
    sleep 5
    sudo docker compose exec api node dist/seed.js
fi

sudo docker compose ps
echo ">> Pronto: http://localhost:8080"