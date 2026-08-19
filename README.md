# Wxuann QR Service

设备资产扫码查询与后台管理系统，前后端分离架构：Vue 3 + Vite + TypeScript 前端、Node.js + Express + TypeScript 后端、MySQL 8 数据库。支持 Docker Compose 一键部署，镜像发布至 Docker Hub。

## 特色

- **控制中心总览**：统计卡片（资产总数 / 已登记 / 遗失）、资产数量趋势（近 12 个月，悬停查看年月与数量）、实时动态、遗失资产待办与最近办结记录、类别占比、最近登记资产一览。
- **遗失资产闭环管理**：查询页“上报拾到”生成待办 → 后台办结并恢复登记，同一资产可保留多次遗失历史；控制中心可直接弹窗办结。
- **主题按时间自动切换**：进入页面按本地时间决定（06:00-18:00 亮色、其余暗色），页面保留手动切换按钮（本次会话内优先）。
- **自适应与稳定性**：资产列表按页面可用高度自动计算每页条数；控制中心面板高度稳定、不随数据跳动。
- **高效批量操作**：支持 Excel / CSV 批量导入（上限 5000 行）与导出（上限 20000 行），自动分配 ID 与 SN、校验类别识别码。
- **安全加固**：JWT 鉴权、SQL 全参数绑定、公开接口限流、丢失资产冻结保护（禁止修改 / 删除 / 改类别）、管理员密码在线修改（scrypt 哈希）。

## 功能

### 公开查询页

- 扫码 / 输入 SN 查询资产详情（TAG、登记时间、备注与自定义字段）。
- **我捡到了这件物品**：上报拾到后以弹窗展示短信 / 邮件两种联系失主方式。
- **恢复已登记（失主专用）**：凭管理员密码办结待处理遗失记录，资产恢复为已登记。

### 后台

- **控制中心（总览）**：统计卡片、资产数量趋势、实时动态、遗失资产待办与最近办结（详情弹窗内可办结）、类别占比、最近登记资产列表。
- **资产列表**：搜索、分类筛选、排序、分页、增删改、批量导入 / 导出、按页面高度自适应每页条数；丢失资产的操作按钮冻结。
- **遗失资产**：待处理 / 已办结分区，办结后自动恢复登记，支持查看每次遗失的详细记录。
- **类别管理**：维护空类别、自动分配两位识别码、重命名同步更新关联资产、删除时清空关联资产类别。
- **网站管理**：站点标题、联系电话 / 邮箱、通知开关（短信 / 邮件）、管理员密码在线修改（立即生效）。

### 主题

- 进入页面按本地时间自动决定主题：06:00-18:00 亮色，其余时间暗色。
- 后台左侧栏与查询页顶栏保留手动切换按钮，手动切换本次会话内优先，刷新页面后重新按时间决定。

## 技术栈

- 前端：Vue 3 + Vite + TypeScript + Vue Router，Nginx 托管静态文件并反代 `/api`
- 后端：Node.js + Express + TypeScript，REST JSON API
- 数据库：MySQL 8（`device`、`lost_record`、`category`、`website_setting`）
- 部署：Docker Compose（`frontend` + `backend`），Docker Hub 镜像 `wxuann/qrassets-frontend`、`wxuann/qrassets-backend`

## 目录结构

```
.
├── frontend/               # Vue 3 前端
│   ├── src/views/          # 页面
│   ├── src/theme.ts        # 按时间自动切换主题
│   ├── Dockerfile
│   └── nginx.conf
├── backend/                # Express REST API
│   ├── src/routes/         # 路由
│   └── Dockerfile
├── nginx/                  # 宿主机 Nginx 示例配置
├── docker/mysql/init/      # MySQL 初始化 SQL（建表）
├── docker-compose.yml
└── .env.example
```

## 部署指南

本指南面向服务器部署。`docker-compose.yml` 只包含 `frontend`（Vue）与 `backend`（Node.js）两个服务，不内置 MySQL，生产环境直接连接已有 MySQL。

### 1. 环境要求

- Docker Engine 20.10+，Docker Compose v2（使用 `docker compose` 命令）。
- MySQL 8 数据库（服务器已有，或本地测试时用 `docker-compose.dev.yml` 临时启动）。
- 数据库账号允许远程连接（如 `user@'%'`），服务器与数据库 3306 端口可达。

### 2. 初始化数据库表

后端启动时仅自动创建 `device` 表；`category`、`lost_record`、`website_setting` 表请先初始化：

```bash
# 方式一：本地用 docker-compose.dev.yml 启动 MySQL，首次启动自动执行 docker/mysql/init/01-init.sql
# 方式二：手动初始化
mysql -h <host> -u <user> -p < docker/mysql/init/01-init.sql
```

### 3. 配置环境变量

复制根目录 `.env.example` 为 `.env` 并填写：

| 变量 | 说明 |
| --- | --- |
| `FRONTEND_PORT` | 前端宿主机端口，默认 `8080` |
| `MYSQL_HOST` | 数据库地址；本机测试时填 `host.docker.internal` |
| `MYSQL_PORT` | 数据库端口，默认 `3306` |
| `MYSQL_DATABASE` | 数据库名 |
| `MYSQL_USER` / `MYSQL_PASSWORD` | 数据库账号与密码 |
| `JWT_SECRET` | JWT 签名密钥，生产环境务必改为随机长字符串 |
| `ADMIN_USER` / `ADMIN_PASS` | 后台登录账号与密码 |

### 4. 启动服务

```bash
# 方式一：从 Docker Hub 拉取镜像（快速启动）
docker compose pull
docker compose up -d --no-build

# 方式二：本地源码构建
docker compose up -d --build

# 查看状态
docker compose ps
```

### 5. 验证部署

- 公开查询页：`http://<服务器IP>:8080/?SN=WA0001CTB`
- 后台登录：`http://<服务器IP>:8080/admin/login`
- 健康检查：`http://<服务器IP>:8080/api/health`

### 6. 绑定域名与 HTTPS（可选）

1. 防火墙 / 安全组放行 `FRONTEND_PORT`，或将域名解析到服务器。
2. 使用宿主机 Nginx 反向代理到 `http://127.0.0.1:8080`（容器内 `/api` 已由前端 Nginx 转发到后端，宿主机只需透传）。
3. 使用 certbot 等工具为域名签发 HTTPS 证书。

### 7. 更新发布

```bash
docker compose up -d --build   # 用新代码重新构建
docker image prune -f          # 清理旧镜像
```

前端 `/assets/` 静态资源带哈希与 30 天 immutable 长缓存，发布后浏览器需强制刷新（`Ctrl+F5`）。

### 8. 常用命令

```bash
docker compose logs -f backend      # 后端日志
docker compose logs -f frontend     # 前端日志
docker compose restart              # 重启服务
docker compose down                 # 停止（数据卷保留）
```

### 9. 常见问题

- **连接数据库失败**：检查 `.env` 的 `MYSQL_*` 配置；确认数据库账号允许远程连接（`user@'%'`）；确认防火墙 / 安全组放行 3306 端口。
- **后端报“表不存在”或字段缺失**：先执行 `docker/mysql/init/01-init.sql` 初始化全部表；确认账号有建表权限。
- **已有 `device` 表缺列**（如 `STATUS`）：手动补列：
  ```sql
  ALTER TABLE device ADD COLUMN STATUS TINYINT NOT NULL DEFAULT 1;
  ```
- **端口被占用**：修改 `.env` 中 `FRONTEND_PORT` 后重新 `docker compose up -d`。
- **更新后页面样式没变化**：浏览器缓存导致，强制刷新（`Ctrl+F5`）。
- **后台接口 401**：`JWT_SECRET` 被修改后，清空浏览器 `localStorage` 重新登录。

## 本地开发

```bash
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

前端开发服务会将 `/api` 代理到 `http://localhost:3000`。

## 环境变量

见 `.env.example`，主要包含：

- `MYSQL_HOST` / `MYSQL_PORT` / `MYSQL_DATABASE` / `MYSQL_USER` / `MYSQL_PASSWORD`
- `JWT_SECRET`
- `ADMIN_USER` / `ADMIN_PASS`

## License

[GNU GPL-3.0](LICENSE)
