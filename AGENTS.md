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

## 测试规则
- 功能改动完成后，**不要自行通过接口、浏览器等方式进行测试**，由用户负责测试并反馈 bug。
- 仅允许做静态检查（如类型检查、构建），不调用真实接口、不修改真实数据库数据做验证。

## 架构

- 前端：Vue 3 + Vite + TypeScript + Vue Router，Nginx 托管静态文件并反代 `/api`。
- 后端：Node.js + Express + TypeScript，提供 REST JSON API。
- 数据库：MySQL 8，使用 `device`、`category` 与 `website_setting` 表。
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
- 后端：Node.js、Express、TypeScript、mysql2、jsonwebtoken、nodemailer（SMTP 邮件）。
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
  - `IS_CLOSED` TINYINT，遗失办理状态：`0` 待处理，`1` 已办结，默认 `0`，索引 `idx_closed`。
  - `SHOW_NOTE` / `SHOW_N1` / `SHOW_N2` TINYINT，对应字段是否在查询页展示，`1` 展示，`0` 隐藏。
- `lost_record`（遗失记录表，同一资产可有多条记录）
  - `ID` INT 主键，自增。
  - `DEVICE_ID` INT，关联 `device.ID`。
  - `SN` VARCHAR(15)，资产序列号。
  - `LOST_TIME` DATETIME，登记时间：网页点击上报的时刻，数据库默认当前时间戳。
  - `CLOSED_TIME` DATETIME，办结时间，未办结为 NULL。
  - `STATUS` TINYINT，记录状态：`0` 待处理，`1` 已办结。
- `operation_log`（系统操作日志表，记录添加/修改/删除/导入/丢失登记/找回/办结等每次操作）
  - `ID` INT 主键，自增。
  - `DEVICE_ID` INT，关联 `device.ID`，可为 NULL（批量导入、删除资产等场景）。
  - `SN` / `TAG` / `TYPE` / `CAT`：操作对象信息，`CAT` 为标签类别（SN 第二位字母）。
  - `ACTION` VARCHAR(20)，日志类型：`add` 添加 / `update` 修改 / `delete` 删除 / `import` 批量导入 / `batch` 批量修改 / `lost` 丢失登记 / `recover` 找回恢复 / `close` 办结。
  - `DETAIL` MEDIUMTEXT，变动说明（如字段前后值）。
  - `CREATED_AT` DATETIME，日志产生时间，数据库默认当前时间戳。
- `category`
  - `name` VARCHAR(50) 主键，用于保存空类别。
  - `code` VARCHAR(2)，两位类别识别码，唯一索引 `uq_category_code`，从 `01` 开始分配。
- `website_setting`
  - `setting_key` VARCHAR(50) 主键。
  - `setting_value` MEDIUMTEXT，保存网站标题（`site_title`）、联系电话（`contact_phone`）、联系邮箱（`contact_email`）、通知开关（`enable_sms` / `enable_email`，`1` 显示 `0` 隐藏）、联系失主模板（`notify_sms_template` / `notify_email_subject` / `notify_email_template` / `notify_email_html`）、通知管理列表（`notify_items`，JSON 数组，邮箱/WebHook 通知项，同一类型可多条，上限 20 条）、SMTP 网关（`smtp_host` / `smtp_port` / `smtp_user` / `smtp_pass` / `smtp_from` / `smtp_secure`）、管理员密码（`admin_pass`，scrypt 加盐哈希）等设置。

## API 路由

公开接口：

- `POST /api/auth/login`
- `GET /api/devices/:sn`
- `POST /api/devices/:sn/found`（前台上报拾到：创建遗失记录并将资产标记为丢失）
- `POST /api/devices/:sn/recover`（前台恢复：验证管理员密码后，办结该资产待处理遗失记录，将丢失资产恢复为已登记并标记已办结）
- `GET /api/settings`（公开设置：网站标题、联系方式、通知开关与联系失主模板，不含 WebHook / SMTP 配置）

后台接口，需 `Authorization: Bearer <token>`：

- `GET /api/admin/devices`
- `POST /api/admin/devices`
- `PUT /api/admin/devices/:id`
- `GET /api/admin/devices/export`（支持 CSV/JSON，可按筛选结果或选中 ID 导出）
- `POST /api/admin/devices/import`（批量导入，类别识别码校验，自动生成 ID 与 SN）
- `POST /api/admin/devices/batch-update`（批量修改 STATUS / TYPE / 分类；包含丢失资产时禁止修改类别）
- `DELETE /api/admin/devices/:id`（丢失状态的资产禁止删除，返回 403）
- `GET /api/admin/lost-devices`（遗失记录合并列表：待处理在前、已办结按登记时间由最近到最远；返回 `pendingCount` 待处理条数）
- `POST /api/admin/lost-devices/:id/close`（办结遗失记录：记录置为已办结；该资产无其他待处理记录时恢复为已登记）
- `GET /api/admin/lost-devices/closed`（已办结遗失记录历史，同一资产可有多条）
- `GET /api/admin/logs`（系统操作日志分页列表，按变动时间倒序）
- `GET /api/admin/logs/:id`（系统操作日志详情）
- `GET /api/admin/stats`（后台统计数据）
- `GET /api/admin/categories`
- `POST /api/admin/categories`
- `PUT /api/admin/categories/:name`
- `DELETE /api/admin/categories/:name`
- `GET /api/admin/settings`（完整设置；`notify_items` 解析为 JSON 数组，SMTP 密码不回显，仅返回 `smtp_pass_set` 标记是否已配置）
- `PUT /api/admin/settings`（校验并保存全部设置；通知项逐条校验，SMTP 密码留空表示保持已保存值）
- `POST /api/admin/settings/notifications/test`（通知测试：短信/邮箱返回模板渲染预览，WebHook 真实发送一次）
- `POST /api/admin/settings/password`（修改管理员密码：验证当前密码后写入数据库，优先于环境变量 `ADMIN_PASS`）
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
- 遗失资产（`STATUS=0`）在资产列表中冻结：前端将“修改/删除”按钮置灰禁用，鼠标悬停按钮显示 tooltip「物品遗失暂时无法操作」，不显示额外警示图标，后端 `PUT /api/admin/devices/:id` 与 `DELETE /api/admin/devices/:id` 返回 403。
- 状态改为丢失（`STATUS=0`）时，创建一条遗失记录（登记时间为网页上报时刻，数据库时间戳，统一按北京时间 UTC+8 展示）并重置 `IS_CLOSED=0`，确保该资产重新出现在遗失资产列表顶部（待处理区）。
- 遗失资产办结（`POST /api/admin/lost-devices/:id/close`）时将该条遗失记录置为已办结并记录办结时间；该资产无其他待处理记录时设置 `IS_CLOSED=1` 且 `STATUS=1`（恢复为已登记），多次遗失的记录全部保留在列表中（已办结区）。
- 查询页（`PublicLookup.vue`）对丢失资产显示“恢复已登记（失主专用）”按钮：输入管理员密码验证通过后，通过 `POST /api/devices/:sn/recover` 办结该资产待处理遗失记录，并将资产恢复为 `STATUS=1`、`IS_CLOSED=1`，无需登录后台。
- 查询页对已登记资产显示“我捡到了这件物品”按钮：确认弹窗后通过 `POST /api/devices/:sn/found` 上报拾到，创建遗失记录并将资产状态更新为丢失，随后通知失主，弹窗展示短信/邮箱两种联系失主方式（外部不单独显示联系按钮）。
- 查询页联系失主内容模板可在“网站管理 → 联系失主”配置（短信 `notify_sms_template`、邮件主题 `notify_email_subject` / 正文 `notify_email_template`），支持 `{{SN}}`、`{{TAG}}`、`{{TYPE}}`、`{{LOST_TIME}}` 等 Liquid 风格占位符（大小写不敏感，未知占位符原样保留）；未配置模板时使用默认文案。短信通过系统短信客户端发送（`sms:`）、邮箱通过邮件客户端发送（`mailto:`）；联系方式（电话/邮箱）来自 `website_setting`。
- 查询页联系失主按钮由 `enable_sms` / `enable_email` 开关控制（`1` 显示，`0` 隐藏），且需同时填写对应号码/邮箱才显示。
- 通知管理（`notify_items`，网站管理页配置）：资产标记为遗失时（单条修改 `PUT /api/admin/devices/:id`、批量修改、查询页上报拾到 `POST /api/devices/:sn/found`）异步发送全部已启用通知项（邮箱 / WebHook，同一类型可配置多条，上限 20 条），发送失败不影响主流程；无已启用通知项时不发送。
- 邮箱通知经 SMTP 网关（`smtp_*`）真实发送至 `contact_email`，未配置 SMTP 时仅渲染模板并记录模拟日志；WebHook 为真实 HTTP 推送（支持 GET/POST/PUT/PATCH、application/json 或 multipart/form-data、自定义 Header，`application/json` 请求体中的占位符值自动 JSON 转义），带 SSRF 防护（拒绝内网 / 保留地址）；短信无网关，系统不自动发送短信。
- 管理员密码可在“网站管理”页在线修改：使用 scrypt 加盐哈希存入 `website_setting.admin_pass`，优先于环境变量 `ADMIN_PASS`，修改后立即生效（登录与前台“恢复已登记”均生效）。

## 安全要求

- 后台 API 使用 JWT Bearer Token 鉴权。
- 前台恢复接口（`POST /api/devices/:sn/recover`）使用管理员密码（`config.adminPass`）校验，密码错误返回 401，不暴露其他信息。
- 所有 SQL 使用参数绑定，禁止字符串拼接。
- API 返回统一 JSON，错误信息不暴露数据库细节。
- 生产环境必须修改 `JWT_SECRET`、`ADMIN_USER`、`ADMIN_PASS`、数据库密码。
- 前端 `localStorage` 中仅保存 `qr_token`（主题按时间自动切换，不再持久化主题设置）。

## 前端约定

- Vue 3 `<script setup lang="ts">`。
- 页面文件放在 `frontend/src/views/`。
- API 请求统一通过 `frontend/src/api/http.ts` 的 `http` 实例。
- 主题使用 `data-theme` 与 CSS 变量；进入页面时按本地时间自动决定主题（06:00-18:00 亮色、其余暗色），逻辑集中在 `frontend/src/theme.ts`。页面保留手动切换按钮（后台左侧栏、查询页顶栏），手动切换本次会话内优先、不写 `localStorage`，刷新后重新按时间决定。
- 后台左侧 Tab 包含：总览（控制中心）、资产列表、遗失资产（有待处理记录时左侧导航显示红色数量徽标）、系统日志、类别管理、网站管理；底部按钮顺序为：收起/展开 → 切换主题 → 退出登录，`powered by` 单独一行置于页面底部；侧栏展开/收起状态由 `frontend/src/railState.ts` 模块级共享，会话内记忆，切换页面不重置。
- 控制中心（`DashboardPage.vue`）：统计卡片、资产数量趋势（最近 12 个月，悬停查看年月与数量）、实时动态（保留最近 5 条）、遗失资产面板（待处理列表与最近办结记录保持同高，详情弹窗内可办结）、类别占比、最近登记资产列表（底部“查看更多”跳转资产列表页）。
- 网站管理页（`UrlManagePage.vue`）：基本信息、联系失主（短信/邮件模板与展示开关）、通知管理（邮箱/WebHook 通知项列表：添加/修改/删除/启用停用/一键测试）、SMTP 网关；占位符说明使用 `frontend/src/components/PlaceholderNotes.vue`，下拉选择使用 `frontend/src/components/SelectDropdown.vue`。
- 查询页提示词精简为仅“通知”类按钮；联系失主按钮仅在上报拾到后以弹窗形式出现。
- 所有需要确认的操作（删除、修改、办结等）一律使用自定义确认弹窗：`frontend/src/confirm.ts` 的 `confirmDialog()` + `frontend/src/components/ConfirmDialog.vue`（已挂载于 `App.vue`），禁止使用浏览器原生 `confirm()` / `alert()`。
- 页面所有时间展示统一为北京时间（UTC+8），由后端格式化后直接展示，前端不做时区转换。
- `xlsx` 只在导入/导出操作时动态 `import()`，不要全局静态引入。
- 构建性能约定：第三方库按 `vue-vendor`（vue、vue-router）、`http-client`（axios）分包；`nginx.conf` 开启 gzip 压缩，`/assets/` 带哈希资源使用 `immutable` 长缓存，`index.html` 不缓存。
- UI 设计约定：遵循现有 Linear 风格暗色优先设计语言（CSS 变量 tokens）；新增动效保持克制、节奏统一，必须尊重 `prefers-reduced-motion`。
- 前端仓库不保留 `package-lock.json`；Dockerfile 只复制 `package.json`，避免 Windows lockfile 导致 Linux Rollup 原生依赖缺失。

## 后端约定

- TypeScript + Express，路由按资源拆分。
- 相对导入使用 `.js` 后缀，符合 `NodeNext`。
- 数据库连接通过 `backend/src/db.ts` 的 `pool`。
- 时间统一以 UTC 存储（mysql2 `timezone: 'Z'`，连接会话执行 `SET time_zone='+00:00'`），接口输出统一转换为北京时间（UTC+8），格式 `YYYY-MM-DD HH:mm`。
- 表结构变更同步维护 `backend/src/db.ts` 与 `docker/mysql/init/01-init.sql`。
- 遗失通知逻辑集中在 `backend/src/notify.ts`：`{{KEY}}` 占位符渲染（大小写不敏感）、WebHook 发送（fetch）与 SSRF 防护、SMTP 邮件发送（nodemailer）；资产标记为遗失时在 `devices.ts` 中异步调用 `notifyLost`。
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
