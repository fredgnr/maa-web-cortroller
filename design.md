# MAA 任务编排系统 — 技术方案

## 1. 项目概述

基于 [MAA (MaaAssistantArknights)](https://github.com/MaaAssistantArknights/MaaAssistantArknights) 的[远程控制协议](https://docs.maa.plus/zh-cn/protocol/remote-control-schema.html)，实现一个任务编排系统。系统包含一个 Web 管理页面和一个后端服务，允许用户创建定时任务计划，由 MAA 客户端自动拉取并执行。

### 1.1 MAA 远程控制协议核心

MAA 通过 HTTP(S) 轮询模式实现远程控制，核心涉及两个端点：

**任务获取端点**（MAA 每 1 秒轮询一次）：

```
POST /api/maa/task
Content-Type: application/json

Request:   { "user": "<user-id>", "device": "<device-id>" }
Response:  { "tasks": [ { "id": "<uuid>", "type": "<TaskType>", "params?": "<value>" } ] }
```

关键特性：**MAA 自动跟踪已执行的任务 ID，相同 ID 不会重复执行。**

**任务汇报端点**（MAA 每完成一个任务后调用）：

```
POST /api/maa/report
Content-Type: application/json

Request:   { "user": "<user-id>", "device": "<device-id>", "task": "<task-uuid>", "status": "SUCCESS|FAILED", "payload": "<string>" }
```

### 1.2 支持的任务类型

| 类型 | 说明 |
|---|---|
| `LinkStart` | 一键长草（执行全部勾选功能） |
| `LinkStart-Base` | 基建换班 |
| `LinkStart-WakeUp` | 唤醒 |
| `LinkStart-Combat` | 刷关 |
| `LinkStart-Recruiting` | 公招 |
| `LinkStart-Mall` | 信用商店 |
| `LinkStart-Mission` | 任务奖励 |
| `LinkStart-AutoRoguelike` | 肉鸽 |
| `LinkStart-Reclamation` | 生息演算 |
| `CaptureImage` | 顺序截图 |
| `CaptureImageNow` | 立即截图 |
| `StopTask` | 停止当前任务 |
| `HeartBeat` | 心跳 |
| `Toolbox-GachaOnce` | 抽卡一次 |
| `Toolbox-GachaTenTimes` | 抽卡十连 |
| `Settings-[Name]` | 修改配置项 |

---

## 2. 核心概念模型

```
┌─────────────────────────────────────────────────┐
│                   TaskPlan (任务计划)              │
│  - id, name, description                        │
│  - tasks: TaskDef[]    (要执行的任务列表)          │
│  - schedule: cron       (执行时间, cron 表达式)     │
│  - enabled: boolean     (是否启用)                 │
│  - createdAt/updatedAt                          │
└───────────────────┬─────────────────────────────┘
                    │ 触发时生成
                    ▼
┌─────────────────────────────────────────────────┐
│              PlanExecution (执行实例)              │
│  - id                                              │
│  - planId, deviceId, userId                     │
│  - status: pending | running | completed | failed│
│  - generatedTaskIds: string[]  (下发给MAA的UUID)  │
│  - startedAt, completedAt                       │
└───────────────────┬─────────────────────────────┘
                    │ 每任务回报
                    ▼
┌─────────────────────────────────────────────────┐
│              TaskResult (任务结果)                 │
│  - taskId: string     (对应MAA回传的task UUID)     │
│  - type: string       (任务类型)                   │
│  - status: SUCCESS | FAILED                     │
│  - payload: string                              │
│  - reportedAt: datetime                         │
└─────────────────────────────────────────────────┘
```

**关键设计决策：** 每个 TaskPlan 触发时，生成一个 PlanExecution 实例 + 一批 UUID 任务。MAA 逐步领取执行，相同 UUID 保证不会重复执行。

---

## 3. 项目结构

```
maa-task-project/
├── package.json                  # workspace root (npm workspaces)
├── tsconfig.base.json            # 共享 TS 配置
├── .eslintrc.json                # ESLint 配置
├── .prettierrc                   # Prettier 配置
├── .gitignore
├── CLAUDE.md                     # Claude 项目上下文
├── design.md                     # 本文件：技术方案
├── Dockerfile                    # 多阶段构建
├── docker-compose.yml            # 快速部署
├── .dockerignore
├── packages/
│   ├── server/                   # 后端 Express 服务
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts          # 入口：初始化 DB、挂载路由、启动服务
│   │       ├── config.ts         # 配置（端口、DB 路径等）
│   │       ├── db/
│   │       │   ├── connection.ts # SQLite 连接 & 初始化（sql.js）
│   │       │   ├── schema.ts     # 建表 DDL
│   │       │   └── sql.js.d.ts   # sql.js 类型声明
│   │       ├── models/           # 数据访问层
│   │       │   ├── TaskPlan.ts
│   │       │   ├── Execution.ts
│   │       │   └── Device.ts
│   │       ├── routes/
│   │       │   ├── plans.ts      # /api/plans CRUD + 手动执行
│   │       │   ├── executions.ts # /api/executions 查询
│   │       │   ├── devices.ts    # /api/devices 查询
│   │       │   └── maa.ts        # /api/maa/* MAA 协议端点（轮询 + 汇报）
│   │       ├── services/
│   │       │   └── schedulerService.ts  # Cron 调度：到期计划 → 创建待执行实例
│   │       └── types/
│   │           └── index.ts      # 服务端类型、常量定义
│   └── web/                      # 前端 React SPA
│       ├── package.json
│       ├── tsconfig.json
│       ├── vite.config.ts
│       ├── index.html
│       └── src/
│           ├── main.tsx          # React 入口（QueryClient + Router）
│           ├── App.tsx           # 路由配置
│           ├── index.css         # Tailwind 入口
│           ├── constants.ts      # 预设常量（CRON_PRESETS, TASK_TYPE_OPTIONS）
│           ├── api/
│           │   └── client.ts     # axios 实例 + API 调用封装
│           ├── types/
│           │   ├── index.ts      # barrel re-export
│           │   ├── task.ts       # TaskType, TaskDef, TaskPlan, CRUD 请求体
│           │   ├── execution.ts  # TaskResult, PlanExecution
│           │   └── device.ts     # Device
│           ├── pages/
│           │   ├── PlansListPage.tsx       # 计划列表页 ✅
│           │   ├── PlanEditPage.tsx        # 新建/编辑计划页 ✅
│           │   ├── ExecutionHistoryPage.tsx # 执行历史页 ✅
│           │   └── DevicesPage.tsx         # 设备列表页 ✅
│           └── components/                 # 通用组件 ✅
│               ├── Layout.tsx              # 全局布局（响应式侧边栏） ✅
│               ├── PlanCard.tsx            # 计划卡片 ✅
│               ├── PlanForm.tsx            # 计划表单（含任务编辑器） ✅
│               ├── TaskItemEditor.tsx      # 单条任务编辑行 ✅
│               └── ConfirmDialog.tsx       # 通用确认弹窗 ✅
```

---

## 4. 技术栈 & 依赖

| 层 | 库 | 用途 |
|---|---|---|
| 后端 | `express` | HTTP 框架 |
| 后端 | `sql.js` | SQLite 数据库（WASM 实现，无需原生编译） |
| 后端 | `node-cron` | Cron 调度器 |
| 后端 | `uuid` | 生成任务 UUID |
| 后端 | `zod` | 请求体校验 |
| 后端 | `cors` | CORS 处理 |
| 前端 | `react` + `react-router-dom` | 框架 & 路由 |
| 前端 | `@mui/material` + `@mui/icons-material` | Material UI 组件库 |
| 前端 | `tailwindcss` + `@tailwindcss/vite` | 样式工具 |
| 前端 | `axios` | HTTP 请求 |
| 前端 | `@tanstack/react-query` | 服务端状态管理 & 缓存 |
| 前端 | `react-hot-toast` | 轻量 Toast 通知 |
| 前端 | `cronstrue` | 将 cron 表达式转换为人类可读描述 |
| 构建 | `vite` | 前端构建工具 |
| 构建 | `tsx` | 后端 dev 模式热重载 |
| 构建 | `concurrently` | 同时启动前后端 dev server |
| 编排 | `npm workspaces` | monorepo 包管理 |

---

## 5. 数据模型设计

### 5.1 SQLite 表结构

```sql
-- 任务计划
CREATE TABLE task_plans (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    description TEXT DEFAULT '',
    tasks       TEXT NOT NULL,             -- JSON: TaskDef[]
    schedule    TEXT NOT NULL,             -- cron 表达式, 如 "0 8 * * *"
    enabled     INTEGER DEFAULT 1,
    created_at  TEXT DEFAULT (datetime('now')),
    updated_at  TEXT DEFAULT (datetime('now'))
);

-- 执行实例
CREATE TABLE plan_executions (
    id              TEXT PRIMARY KEY,
    plan_id         TEXT NOT NULL,
    user_id         TEXT NOT NULL,
    device_id       TEXT NOT NULL,
    status          TEXT DEFAULT 'pending', -- pending | running | completed | failed
    task_count      INTEGER DEFAULT 0,
    completed_count INTEGER DEFAULT 0,
    started_at      TEXT,
    completed_at    TEXT,
    created_at      TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (plan_id) REFERENCES task_plans(id)
);

-- 任务结果
CREATE TABLE task_results (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    execution_id TEXT NOT NULL,
    task_id     TEXT NOT NULL,             -- 下发给 MAA 的 UUID
    type        TEXT NOT NULL,
    status      TEXT,                      -- SUCCESS | FAILED
    payload     TEXT DEFAULT '',
    reported_at TEXT,
    FOREIGN KEY (execution_id) REFERENCES plan_executions(id)
);

-- 已知设备（自动注册）
CREATE TABLE devices (
    device_id   TEXT NOT NULL,
    user_id     TEXT NOT NULL,
    last_seen   TEXT DEFAULT (datetime('now')),
    PRIMARY KEY (device_id, user_id)
);
```

### 5.2 TypeScript 类型定义

```typescript
// ===== 共享类型 =====

type TaskType =
  | 'LinkStart'
  | 'LinkStart-Base'
  | 'LinkStart-WakeUp'
  | 'LinkStart-Combat'
  | 'LinkStart-Recruiting'
  | 'LinkStart-Mall'
  | 'LinkStart-Mission'
  | 'LinkStart-AutoRoguelike'
  | 'LinkStart-Reclamation'
  | 'CaptureImage'
  | 'CaptureImageNow'
  | 'StopTask'
  | 'HeartBeat'
  | 'Toolbox-GachaOnce'
  | 'Toolbox-GachaTenTimes'
  | `Settings-${string}`;

interface TaskDef {
  id: string;          // 前端生成的临时 ID，用于 React key
  type: TaskType;
  params?: string;     // 仅 Settings-* 类型需要
}

interface TaskPlan {
  id: string;
  name: string;
  description: string;
  tasks: TaskDef[];
  schedule: string;     // cron 表达式
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

interface PlanExecution {
  id: string;
  planId: string;
  planName: string;
  userId: string;
  deviceId: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  taskCount: number;
  completedCount: number;
  results: TaskResult[];
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

interface TaskResult {
  id: number;
  taskId: string;
  type: string;
  status: 'SUCCESS' | 'FAILED' | null;
  payload: string;
  reportedAt: string | null;
}

interface Device {
  deviceId: string;
  userId: string;
  lastSeen: string;
}
```

---

## 6. API 设计

### 6.1 管理 API（供 Web 前端调用）

| 方法 | 路径 | 说明 |
|---|---|---|
| `GET` | `/api/plans` | 获取所有计划列表 |
| `POST` | `/api/plans` | 创建新计划 |
| `GET` | `/api/plans/:id` | 获取单个计划详情 |
| `PUT` | `/api/plans/:id` | 更新计划 |
| `DELETE` | `/api/plans/:id` | 删除计划 |
| `POST` | `/api/plans/:id/run` | 手动立即执行（生成一次执行实例） |
| `GET` | `/api/executions` | 获取执行历史（按时间倒序） |
| `GET` | `/api/executions/:id` | 获取单次执行详情（含所有任务结果） |
| `GET` | `/api/devices` | 获取已知设备列表 |

**请求/响应示例：**

```typescript
// POST /api/plans  - 创建计划
// Request Body:
{
  "name": "每日清体力",
  "description": "每天早8点清体力 + 收菜",
  "tasks": [
    { "id": "t1", "type": "LinkStart-Combat" },
    { "id": "t2", "type": "LinkStart-Base" },
    { "id": "t3", "type": "CaptureImage" }
  ],
  "schedule": "0 8 * * *",
  "enabled": true
}

// Response: TaskPlan (带 id, createdAt 等)
```

### 6.2 MAA 协议 API（供 MAA 客户端调用，无需认证）

#### `POST /api/maa/task` — 任务获取

```
Request:  { "user": "xxx", "device": "yyy" }

Response (有任务):
{
  "tasks": [
    { "id": "a1b2c3d4-...", "type": "LinkStart-Combat" },
    { "id": "e5f6g7h8-...", "type": "CaptureImage" }
  ]
}

Response (无任务):
{ "tasks": [] }
```

#### `POST /api/maa/report` — 任务汇报

```
Request:  { "user": "xxx", "device": "yyy", "task": "a1b2c3d4-...", "status": "SUCCESS", "payload": "..." }
Response: 200 OK (空 body)
```

---

## 7. 核心业务逻辑

### 7.1 调度触发流程

```
┌──────────┐   每分钟检查     ┌──────────────────┐
│  Cron    │ ──────────────→ │ schedulerService │
│ (node-cron)               │ 遍历所有 enabled  │
└──────────┘                │ 计划，匹配 cron    │
                            └────────┬─────────┘
                                     │ 匹配成功
                                     ▼
                            ┌──────────────────┐
                            │ 创建 PlanExecution │
                            │ status = pending   │
                            │ 预生成 N 个 UUID   │
                            └────────┬─────────┘
                                     │
                            （等待 MAA 来取）
```

### 7.2 MAA 轮询处理（核心）

```
MAA POST /api/maa/task { user, device }
                │
                ▼
        ┌───────────────┐
        │ 1. 查找该 device │
        │   status=running│── 有 ──→ 返回未完成的 tasks（相同 UUID）
        │   的执行实例     │          MAA 不会重复执行已完成的 ID
        └───────┬───────┘
                │ 无 running
                ▼
        ┌───────────────┐
        │ 2. 查找 status │
        │   =pending 的  │── 有 ──→ 改为 running，返回 tasks
        │   执行实例      │
        └───────┬───────┘
                │ 无 pending
                ▼
          返回 { tasks: [] }
```

### 7.3 任务汇报处理

```
MAA POST /api/maa/report { user, device, task, status, payload }
                │
                ▼
        ┌───────────────────────┐
        │ 根据 task UUID 找到    │
        │ 对应的 PlanExecution   │
        └───────────┬───────────┘
                    ▼
        ┌───────────────────────┐
        │ 写入 task_results 表   │
        │ 更新 completed_count   │
        └───────────┬───────────┘
                    ▼
        ┌───────────────────────┐
        │ completed_count       │
        │ == task_count ?       │── 是 ──→ 标记 execution 为 completed
        │                       │         更新 completed_at
        └───────────────────────┘
```

### 7.4 执行策略

- 任务计划不绑定特定设备
- Cron 触发时创建 pending 状态的 execution
- **第一个来轮询的设备**获取并执行该批次任务
- 如果设备已有 running 的 execution，优先让它跑完，不会分配新任务

---

## 8. 前端页面设计

### 8.1 布局

```
┌──────────────────────────────────────────────┐
│  MAA 任务编排系统                              │
├──────────┬───────────────────────────────────┤
│ 侧边栏    │                                   │
│          │         主内容区                     │
│ · 计划列表 │    ┌──────────────────────────┐   │
│ · 执行历史 │    │                          │   │
│ · 设备列表 │    │                          │   │
│          │    │                          │   │
│          │    └──────────────────────────┘   │
│          │                                   │
└──────────┴───────────────────────────────────┘
```

### 8.2 各页面功能（已全部实现）

**计划列表页 (`/plans`)** ✅
- 卡片列表展示所有计划
- 每项：名称、描述、cron（人类可读）、任务标签、启用状态开关
- 操作按钮：编辑、删除（含确认弹窗）、立即执行
- 顶栏：新建计划按钮
- 空状态：引导创建第一个计划

**计划编辑页 (`/plans/new`, `/plans/:id/edit`)** ✅
- 名称输入框、描述输入框、Cron 表达式输入
- Cron 快捷预设按钮
- 启用开关
- 任务列表编辑器：添加/删除任务行
  - 每行：类型下拉选择 + 参数输入（仅 Settings 类型显示）
- 表单校验、保存/取消按钮

**执行历史页 (`/executions`)** ✅
- 表格展示所有执行记录，支持分页
- 列：计划名称、设备、状态标签、任务进度、开始/完成时间
- 点击展开查看具体任务结果列表（按需加载）
- 每 10 秒自动刷新

**设备列表页 (`/devices`)** ✅
- 表格展示所有见过的 MAA 设备
- 列：User ID、Device ID、最后在线时间
- 每 15 秒自动刷新

### 8.3 路由

```
/                    → 重定向到 /plans
/plans               → 计划列表页
/plans/new           → 新建计划页
/plans/:id/edit      → 编辑计划页
/executions          → 执行历史页
/devices             → 设备列表页
```

---

## 9. Docker 部署

### 9.1 架构

```
                    ┌──────────────────────────┐
                    │      Docker Container     │
                    │                          │
   :3000 ──────────►│     Express (port 3000)  │
                    │          │               │
                    │     ┌────┴────┐          │
                    │     │         │          │
                    │  /api/*   /* (SPA)      │
                    │  (路由)   (静态文件)     │
                    │     │         │          │
                    │  SQLite   web/dist      │
                    └──────────────────────────┘
```

- 开发模式：Vite dev server (:5173) proxy `/api` → Express (:3001)，支持 HMR
- 生产模式：Vite build → 静态文件，Express 同时 serve API + 静态文件，**单端口 3000**

### 9.2 Dockerfile（多阶段构建）

```dockerfile
# ============ 阶段 1: 构建前端 ============
FROM node:22-alpine AS web-builder
WORKDIR /app

# 复制根 workspace 配置
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/web/package.json packages/web/
COPY packages/web/tsconfig.json packages/web/
COPY packages/web/vite.config.ts packages/web/
COPY packages/web/index.html packages/web/

# 安装前端依赖
RUN npm ci --workspace=web --include=dev

# 复制前端源码并构建
COPY packages/web/src/ packages/web/src/
RUN npm run build --workspace=web

# ============ 阶段 2: 构建后端 ============
FROM node:22-alpine AS server-builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/server/package.json packages/server/
COPY packages/server/tsconfig.json packages/server/

RUN npm ci --workspace=server --include=dev

COPY packages/server/src/ packages/server/src/
RUN npm run build --workspace=server

# ============ 阶段 3: 运行镜像 ============
FROM node:22-alpine AS runner
WORKDIR /app

# 只复制运行时需要的东西
COPY --from=server-builder /app/packages/server/dist/ ./dist/
COPY --from=server-builder /app/packages/server/node_modules/ ./node_modules/
COPY --from=web-builder /app/packages/web/dist/ ./public/

# SQLite 数据持久化目录
RUN mkdir -p /app/data
VOLUME ["/app/data"]

ENV NODE_ENV=production
ENV PORT=3000
ENV DB_PATH=/app/data/maa.db

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/api/health', (r) => { process.exit(r.statusCode === 200 ? 0 : 1); })"

CMD ["node", "dist/index.js"]
```

### 9.3 Docker Compose

```yaml
version: '3.8'
services:
  maa-scheduler:
    build: .
    ports:
      - "3000:3000"
    volumes:
      - maa-data:/app/data
    restart: unless-stopped
    environment:
      - NODE_ENV=production
      - PORT=3000
      - DB_PATH=/app/data/maa.db

volumes:
  maa-data:
    driver: local
```

---

## 10. 构建与运行

```bash
# 开发
npm install
npm run dev                  # 前端 :5173 + 后端 :3001

# Docker
docker build -t maa-scheduler .
docker run -d -p 3000:3000 -v maa-data:/app/data maa-scheduler
docker compose up -d

# MAA 配置
# 任务获取地址: http://<host>:3000/api/maa/task
# 任务汇报地址: http://<host>:3000/api/maa/report

# Web 管理页面
# http://<host>:3000
```

---

## 11. 关键实现注意事项

| 项 | 说明 |
|---|---|
| **数据持久化** | SQLite 文件存储在 `/app/data/maa.db`，通过 volume 挂载到宿主机 |
| **单端口** | Express serve API + 静态文件，MAA 和 Web 管理页面都走 3000 端口 |
| **SPA Fallback** | 所有非 `/api` 的 GET 请求返回 `index.html`，支持前端 History 路由 |
| **CORS** | 开发环境 Vite proxy 解决跨域；生产环境同源无需处理 |
| **并发安全** | SQLite WAL 模式 + 事务保证 execution 分配不重复 |
| **任务幂等** | 利用 MAA "相同 ID 不重复执行" 特性，同一批任务 UUID 保持不变 |
| **手动执行** | `POST /api/plans/:id/run` 创建不依赖 cron 的 execution |
| **MAA 端点无需认证** | 管理 API 后续可扩展 API Key 认证 |
