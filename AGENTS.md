# AGENTS.md

Wxuann QR Service —— 设备资产扫码查询与后台管理系统。

GitHub 发布仓库：`https://github.com/wzx2007430/qrassets.git`（只提交 `public/`）。

## 双目录维护约定（最高优先级，每次改动必须遵守）

项目源码同时存在于 `public/`（发行版）与 `private/`（开发版），根目录仅保留本文件与 `public/`、`private/` 两个目录。

### 1. 每次修改必须双目录同步
- **任何代码/文件修改（含新增、删除、重命名、内容变更）必须同时在 `public/` 与 `private/` 中应用相同改动**，业务代码保持完全一致。
- 默认流程：先在 `private/`（开发版，含真实配置，可直接测试）中完成并验证改动，再把相同改动应用到 `public/`，并对 `public/` 做发行化处理（清理敏感信息）。
- 改动完成后必须对比两个目录，确认除“允许的差异”（见第 4 节）外完全一致。

### 2. `public/` 必须保持发行状态（严格清理隐私数据）
- `public/` 是发行版，**不得包含任何真实凭据或隐私数据**，包括但不限于：
  - 数据库密码：`MYSQL_PASSWORD`、`MYSQL_ROOT_PASSWORD`、`DB_PASS` 等，一律为占位符。
  - 服务器 IP / 主机地址：`MYSQL_HOST` 必须为占位符，禁止出现真实 IP。
  - JWT 密钥：`JWT_SECRET` 必须为占位符。
  - 后台管理员密码：`ADMIN_PASS` 等，必须为占位符。
- `.env` 必须是占位模板（部署者自行 `cp .env.example .env` 并填写真实值）。
- 代码中的默认密码/密钥兜底值（如 `backend/src/config.ts`、`docker-compose*.yml`）一律使用占位符，禁止出现真实密码。
- 不含 `node_modules`、`dist` 等开发/构建产物；`public/.git` 用于 GitHub 发布。
- 每次改动后必须检查：在 `public/` 中搜索真实密码、IP、JWT 密钥等敏感串，确保 0 命中。

### 3. `private/` 保持现状不动（真实配置只存在于这里）
- `private/` 是开发现状副本，**除非用户明确要求，不得改动其中的业务代码、`.env` 与敏感配置**。
- 尤其数据库配置：`.env` 中的服务器 IP、数据库密码、JWT 密钥、后台密码保持真实值不变。
- 本地测试直接连服务器数据库时，一律在 `private/` 下操作（`npm run dev` / `docker compose`）。
- `private/` 仅用于本地测试，**不要提交或推送到 GitHub**；需要更新线上仓库时只提交 `public/`。

### 4. 两边允许的差异（仅限以下）
- 敏感配置：`public` 占位 vs `private` 真实（`.env` 及代码中的默认凭据兜底值）。
- 构建产物与依赖：`node_modules`、`dist`（仅 `private` 保留）。
- 版本库：`public/.git`（GitHub 发布仓库）与 `private/.git`（本地测试仓库）均可存在；提交/推送只操作 `public/`。
- 除以上外，所有源码逻辑、页面、接口、文档必须完全一致。

### 5. 数据库配置特殊说明
- 数据库配置是两边差异的核心：`public/` 中 `MYSQL_*`、`DB_*` 一律为占位符；`private/` 中保留真实值。
- 修改数据库相关代码（连接、建表、路由、初始化 SQL）时，两个目录都要改；改完必须确认 `public/` 未引入真实连接信息。

### 6. 发布规则
- GitHub 仓库：`https://github.com/wzx2007430/qrassets.git`，远端为 `origin`，分支为 `main`。
- Docker Hub 镜像：`wxuann/qrassets-backend`、`wxuann/qrassets-frontend`。
- 发布代码时在 `public/` 下提交并推送；Docker Hub 的 Overview 需要登录 Docker Hub 手动编辑，`docker push` 不会同步 GitHub README。

## 架构

- 前端：Vue 3 + Vite + TypeScript + Vue Router，Nginx 托管静态文件并反代 `/api`。
- 后端：Node.js + Express + TypeScript，提供 REST JSON API。
- 数据库：MySQL 8，使用 `device` 与 `category` 表。
- 部署：Docker Compose；生产环境默认复用已有 MySQL 容器，只部署 `frontend` 和 `backend`。

## 目录结构

```
.
├── AGENTS.md                 # 本指令（根目录）
├── public/                   # 发行版（无敏感信息，可发布/部署）
│   ├── frontend/             # Vue 3 前端（src/views、src/api/http.ts、Dockerfile、nginx.conf）
│   ├── backend/              # Express REST API（src/routes、src/db.ts、Dockerfile、.env.example）
│   ├── nginx/                # 宿主机外部 Nginx 示例
│   ├── docker/mysql/init/    # MySQL 初始化 SQL
│   ├── docker-compose.yml    # 生产：frontend + backend
│   ├── docker-compose.dev.yml# 本地：额外启动 MySQL
│   ├── .env.example          # 环境变量示例
│   ├── .env                  # 占位模板（部署者自行填写）
│   └── Dockerfile / README.md
└── private/                  # 开发版（现状副本，含真实 .env 与 .git）
    └── 结构与 public 相同（另含 node_modules、dist、.git）
```

## 技术栈

- 前端：Vue 3、TypeScript、Vite、Vue Router、Axios。
- 后端：Node.js、Express、TypeScript、mysql2、jsonwebtoken。
- 数据库：MySQL 8。
- 部署：Docker、Nginx。

## 环境变量

根目录 `.env.example`：

- `FRONTEND_PORT`：前端宿主机端口，默认 `8080`。
- `MYSQL_HOST` / `MYSQL_PORT` / `MYSQL_DATABASE` / `MYSQL_USER` / `MYSQL_PASSWORD`
- `MYSQL_ROOT_PASSWORD`：本地开发 MySQL root 密码。
- `JWT_SECRET`：JWT 签名密钥。
- `ADMIN_USER` / `ADMIN_PASS`：后台登录账号。

后端另有 `backend/.env.example`，本地开发时复制为 `backend/.env`。

## 数据表

- `device`
  - `ID` INT 主键，无自增。
  - `SN` VARCHAR(15)，设备序列号，唯一索引 `uq_sn`。
  - `TAG` VARCHAR(255)。
  - `TYPE` VARCHAR(50)，资产类别。
  - `TIME` VARCHAR(15)，格式 `YYYY-MM`。
  - `NOTE`、`N1`、`N2` MEDIUMTEXT。
  - `STATUS` TINYINT，状态码：`1` 已登记，`0` 丢失，默认 `1`。
  - `SHOW_NOTE` / `SHOW_N1` / `SHOW_N2` TINYINT，对应字段是否在查询页展示，`1` 展示，`0` 隐藏。
- `category`
  - `name` VARCHAR(50) 主键，用于保存空类别。
  - `code` VARCHAR(2)，两位类别识别码，唯一索引 `uq_category_code`，从 `01` 开始分配。

## API 路由

公开接口：

- `POST /api/auth/login`
- `GET /api/devices/:sn`

后台接口，需 `Authorization: Bearer <token>`：

- `GET /api/admin/devices`
- `POST /api/admin/devices`
- `PUT /api/admin/devices/:id`
- `GET /api/admin/devices/export`（支持 CSV/JSON，可按筛选结果或选中 ID 导出）
- `POST /api/admin/devices/import`（批量导入，类别识别码校验，自动生成 ID 与 SN）
- `POST /api/admin/devices/batch-update`（批量修改 STATUS / TYPE / 分类）
- `DELETE /api/admin/devices/:id`
- `GET /api/admin/categories`
- `POST /api/admin/categories`
- `PUT /api/admin/categories/:name`
- `DELETE /api/admin/categories/:name`
- `GET /api/health`

## 核心业务规则

- SN 自动生成：`W + 分类字母 + 四位编号 + 三位随机大写字母`。
- 分类 = SN 第二位英文字母，用于页面筛选与展示。
- `TYPE` 是资产类别字段；空类别保存在 `category` 表。
- 类别重命名时同步更新 `device.TYPE` 与 `category.name`。
- 删除类别时清空关联资产的 `TYPE`，并删除 `category` 记录。
- 类别识别码为两位数字（`01` 起），导入模板与类别列表都要体现该识别码。
- 导入表格列固定为 `TAG、TYPE、TIME、NOTE、N1、N2`；`TYPE` 填类别识别码，`TIME` 为 `YYYY-MM`。
- 导入时由系统自动生成 `ID` 与 `SN`，`STATUS` 默认 `1`，三个展示设置默认 `1`。
- 导出格式支持 `.xlsx` 与 `.csv`；导出范围支持当前筛选结果或当前选中项。
- 导入/导出单次行数上限：导入 `5000` 行，导出 `20000` 行。
- 资产列表首页按页面可用高度自动计算并固定显示可容纳项数，首次打开、返回页面、切回资产列表时都会重新适配。
- 前端表格排序、搜索、分类筛选参数统一通过 query string 传给后端。

## 安全要求

- 后台 API 使用 JWT Bearer Token 鉴权。
- 所有 SQL 使用参数绑定，禁止字符串拼接。
- API 返回统一 JSON，错误信息不暴露数据库细节。
- 生产环境必须修改 `JWT_SECRET`、`ADMIN_USER`、`ADMIN_PASS`、数据库密码。
- 前端 `localStorage` 中仅保存 `qr_token` 与主题设置。

## 前端约定

- Vue 3 `<script setup lang="ts">`。
- 页面文件放在 `frontend/src/views/`。
- API 请求统一通过 `frontend/src/api/http.ts` 的 `http` 实例。
- 主题使用 `data-theme` 与 CSS 变量，暗色为默认。
- `xlsx` 只在导入/导出操作时动态 `import()`，不要全局静态引入。
- 前端仓库不保留 `package-lock.json`；Dockerfile 只复制 `package.json`，避免 Windows lockfile 导致 Linux Rollup 原生依赖缺失。

## 后端约定

- TypeScript + Express，路由按资源拆分。
- 相对导入使用 `.js` 后缀，符合 `NodeNext`。
- 数据库连接通过 `backend/src/db.ts` 的 `pool`。
- 表结构变更同步维护 `backend/src/db.ts` 与 `docker/mysql/init/01-init.sql`。
- JSON 请求体上限使用 `express.json({ limit: '15mb' })`。
- 涉及 ID/SN 分配的写操作（导入、新建、批量修改）使用 MySQL advisory lock `qrservice_device_write` 串行化。

## 本地开发

在 `private/` 下进行（保留真实数据库配置）：

```bash
cd private
# 后端
cd backend
npm install
cp .env.example .env
npm run dev

# 前端
cd frontend
npm install
npm run dev
```

前端开发服务会代理 `/api` 到 `http://localhost:3000`。

## Docker 部署

发布/部署在 `public/` 下进行（发行版，敏感信息为占位符）：

```bash
cd public
cp .env.example .env
# 在 .env 中填写真实的数据库、JWT_SECRET、后台账号等
docker compose up -d --build
```

本地同时启动 MySQL：

```bash
cd public
cp .env.example .env
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
```

推送 Docker Hub：

```bash
cd public
docker login -u wxuann
docker compose build backend frontend
docker compose push
```
