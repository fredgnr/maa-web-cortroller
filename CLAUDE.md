# CLAUDE.md

## 项目概述

MAA 任务编排系统 — 基于 [MAA (MaaAssistantArknights)](https://github.com/MaaAssistantArknights/MaaAssistantArknights) 远程控制协议的任务编排平台。允许用户创建定时任务计划，MAA 客户端自动拉取并执行。包含一个 Web 管理页面和后端 API 服务。

## 技术栈

- **语言**: TypeScript (strict mode)
- **Monorepo**: npm workspaces
- **后端**: Express.js + sql.js (SQLite WASM) + node-cron + zod
- **前端**: React 18 + Vite + Material UI + Tailwind CSS + React Router + TanStack React Query
- **部署**: Docker 多阶段构建，单容器单端口 (3000)，Express 同时 serve API + 静态文件

## 项目结构

```
maa-task-project/
├── package.json              # workspace root
├── tsconfig.base.json        # 共享 TS 配置
├── .eslintrc.json            # ESLint 配置
├── .prettierrc               # Prettier 配置
├── .gitignore
├── design.md                 # 完整技术方案文档
├── Dockerfile                # 多阶段构建 (3 阶段: 前端构建 → 后端构建 → 运行时镜像)
├── docker-compose.yml        # Docker Compose 部署配置
├── .dockerignore
├── packages/
│   ├── server/               # 后端 Express 服务
│   │   └── src/
│   │       ├── index.ts      # 入口：初始化 DB、挂载路由、启动调度器、HTTP/HTTPS 双协议
│   │       ├── config.ts     # 配置（端口、DB 路径等）
│   │       ├── db/
│   │       │   ├── connection.ts  # sql.js 连接管理
│   │       │   ├── schema.ts      # 建表 DDL
│   │       │   └── sql.js.d.ts    # sql.js 类型声明
│   │       ├── models/       # 数据访问层
│   │       │   ├── TaskPlan.ts
│   │       │   ├── Execution.ts
│   │       │   └── Device.ts
│   │       ├── routes/
│   │       │   ├── plans.ts      # /api/plans CRUD + 手动执行
│   │       │   ├── executions.ts # /api/executions 查询
│   │       │   ├── devices.ts    # /api/devices 查询
│   │       │   └── maa.ts        # /api/maa/* MAA 协议端点
│   │       ├── services/
│   │       │   └── schedulerService.ts  # Cron 调度
│   │       └── types/
│   │           └── index.ts      # 服务端类型 & 常量
│   └── web/                  # 前端 React SPA
│       └── src/
│           ├── main.tsx      # React 入口（QueryClient + Router + Toast）
│           ├── App.tsx       # 路由配置
│           ├── index.css     # Tailwind 入口
│           ├── constants.ts  # 预设常量（WEEKDAY_OPTIONS, TIME_OPTIONS, TASK_TYPE_OPTIONS）
│           ├── api/
│           │   └── client.ts # axios 实例 + API 调用封装
│           ├── types/
│           │   ├── index.ts      # barrel re-export
│           │   ├── task.ts       # TaskType, TaskDef, TaskPlan, CRUD 请求体
│           │   ├── execution.ts  # TaskResult, PlanExecution
│           │   └── device.ts     # Device
│           ├── pages/        # 页面组件 ✅
│           │   ├── PlansListPage.tsx
│           │   ├── PlanEditPage.tsx
│           │   ├── ExecutionHistoryPage.tsx
│           │   └── DevicesPage.tsx
│           └── components/   # 通用组件 ✅
│               ├── Layout.tsx
│               ├── PlanCard.tsx
│               ├── PlanForm.tsx
│               ├── TaskItemEditor.tsx
│               └── ConfirmDialog.tsx
```

## 关键设计决策

1. **sql.js 数据库** — WASM 实现，无需原生编译；文件持久化，通过 Docker volume 挂载
2. **任务幂等** — 利用 MAA "相同 ID 不重复执行" 特性，同一批次任务 UUID 保持不变直到全部完成
3. **执行策略** — Cron 触发时创建 pending execution，第一个来轮询的设备获取任务
4. **单端口部署** — 生产环境 Express serve API + 静态文件；开发环境 Vite proxy 到 Express
5. **MAA 端点无需认证** — `/api/maa/*` 端点对应 MAA 客户端，协议本身不支持认证
6. **HTTPS (3000) + HTTP (3001)** — 端口恒定，证书可选；多架构镜像 (amd64 + arm64)

## 构建与部署

每次代码修改完成后，必须重新构建并部署 Docker 镜像：

```bash
# 1. 类型检查 + 本地构建
npm run build

# 2. 停止旧容器
docker compose down

# 3. 重新构建镜像（必须用 compose build --no-cache，docker build 构建的镜像不会被 compose up 使用）
docker compose build --no-cache

# 4. 启动新容器
docker compose up -d

# 5. 验证（HTTPS + HTTP 双端口）
curl -sk https://localhost:3000/api/health
curl -s http://localhost:3001/api/health
```

**重要**：docker compose 使用自己的 image tag（`maa-task-project-maa-scheduler`），不能用 `docker build` 替代。修改代码后必须走 `docker compose build --no-cache && docker compose up -d` 流程。

## 开发命令

```bash
npm install              # 安装所有依赖
npm run dev              # 同时启动前后端 (server:3001 + web:5173)
npm run dev:server       # 仅启动后端
npm run dev:web          # 仅启动前端
npm run build            # 构建前后端
npm run lint             # ESLint 检查
npm run lint:fix         # ESLint 自动修复
docker build -t maa-scheduler .
docker compose up -d
```

## 编码约定

- 所有代码使用 TypeScript，类型定义按模块拆分到独立文件
- 文件名使用 camelCase（组件文件 PascalCase）
- API 路由前缀 `/api/`，MAA 端点前缀 `/api/maa/`
- 前端使用 React Hooks + 函数组件
- 数据库操作使用 sql.js 的 prepare/bind/step 模式（exec 不支持参数绑定）
- 请求校验使用 zod schema
- 错误处理统一在路由层 try-catch，返回 `{ error: string }` 格式
- 前端类型与后端类型保持对齐，按 task / execution / device 模块组织
