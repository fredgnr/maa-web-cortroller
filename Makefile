.PHONY: help install dev dev-server dev-web build start lint lint-fix clean deploy docker-up docker-down docker-logs

# 默认目标
help:
	@echo "MAA 任务编排系统"
	@echo ""
	@echo "开发:"
	@echo "  make install       安装所有依赖"
	@echo "  make dev           同时启动前后端 (server:3001 + web:5173)"
	@echo "  make dev-server    仅启动后端"
	@echo "  make dev-web       仅启动前端"
	@echo ""
	@echo "构建:"
	@echo "  make build         构建前后端"
	@echo "  make typecheck     类型检查"
	@echo "  make lint          ESLint 检查"
	@echo "  make lint-fix      ESLint 自动修复"
	@echo "  make clean         清理构建产物"
	@echo ""
	@echo "Docker:"
	@echo "  make deploy        构建并重新部署 (buildx 多架构镜像 + compose up)"
	@echo "  make docker-up     启动容器 (docker compose)"
	@echo "  make docker-down   停止容器"
	@echo "  make docker-logs   查看容器日志"

# ===== 依赖 =====
install:
	npm install

# ===== 开发 =====
dev:
	npm run dev

dev-server:
	npm run dev:server

dev-web:
	npm run dev:web

# ===== 构建 =====
build:
	npm run build

typecheck:
	npx -w packages/server tsc --noEmit
	npx -w packages/web tsc --noEmit

start:
	npm run start

# ===== 代码质量 =====
lint:
	npm run lint

lint-fix:
	npm run lint:fix

format:
	npx prettier --write "packages/*/src/**/*.{ts,tsx}"

# ===== 清理 =====
clean:
	rm -rf packages/server/dist
	rm -rf packages/web/dist
	rm -rf node_modules
	rm -rf data

# ===== 部署 =====
deploy: build
	docker compose down
	docker compose build --no-cache
	docker compose up -d
	@echo ""
	@echo "✅ 部署完成: https://localhost:3000  |  http://localhost:3001"

# ===== 多架构构建（发布用） =====
docker-buildx:
	docker buildx build \
		--platform linux/amd64,linux/arm64 \
		--tag maa-scheduler:latest \
		--load \
		.

docker-buildx-push:
	docker buildx build \
		--platform linux/amd64,linux/arm64 \
		--tag $(TAG) \
		--push \
		.

# ===== Docker Compose =====
docker-up:
	docker compose up -d

docker-down:
	docker compose down

docker-logs:
	docker compose logs -f
