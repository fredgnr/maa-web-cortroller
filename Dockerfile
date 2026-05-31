# ============ 阶段 1: 安装依赖 ============
FROM --platform=$BUILDPLATFORM node:22-alpine AS builder
WORKDIR /app

ARG TARGETPLATFORM
ARG BUILDPLATFORM

# 复制所有配置文件
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/server/package.json packages/server/
COPY packages/web/package.json packages/web/
COPY packages/server/tsconfig.json packages/server/
COPY packages/web/tsconfig.json packages/web/
COPY packages/web/vite.config.ts packages/web/
COPY packages/web/index.html packages/web/

# 复制源码
COPY packages/server/src/ packages/server/src/
COPY packages/web/src/ packages/web/src/

# 安装所有依赖并构建
RUN npm ci --include=dev
RUN npm run build

# ============ 阶段 2: 运行镜像 ============
FROM node:22-alpine AS runner
WORKDIR /app

# 复制后端构建产物
COPY --from=builder /app/packages/server/dist/ ./dist/
# 复制运行时依赖
COPY --from=builder /app/node_modules/ ./node_modules/
# 复制前端构建产物
COPY --from=builder /app/packages/web/dist/ ./public/

# SQLite 数据持久化目录
RUN mkdir -p /app/data
VOLUME ["/app/data"]

ENV NODE_ENV=production
ENV DB_PATH=/app/data/maa.db

EXPOSE 3000 3001

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3001/api/health', (r) => { process.exit(r.statusCode === 200 ? 0 : 1); })"

CMD ["node", "dist/index.js"]
