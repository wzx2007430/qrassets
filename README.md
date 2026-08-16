# Wxuann QR Service

设备资产扫码查询与后台管理系统，采用前后端分离架构。

## 技术栈

- 前端：Vue 3 + Vite + TypeScript
- 后端：Node.js + Express + TypeScript
- 数据库：MySQL 8
- 部署：Docker Compose + Nginx

## 目录结构

```
.
├── frontend/               # Vue 3 前端
│   ├── src/views/          # 页面
│   ├── Dockerfile
│   └── nginx.conf
├── backend/                # Express REST API
│   ├── src/routes/         # 路由
│   └── Dockerfile
├── nginx/                  # 宿主机 Nginx 示例配置
├── docker/mysql/init/      # MySQL 初始化 SQL
├── docker-compose.yml
└── .env.example
```

## 功能

- 公开查询：`GET /api/devices/:sn`
- 后台登录：`POST /api/auth/login`
- 资产列表：搜索、分类筛选、排序、分页、增删改、批量导入、表格导出。
- 类别管理：支持添加空类别、重命名、删除，并自动分配两位识别码。
- 资产列表首页按页面可用高度自动适配每页条数。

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

## 部署指南

本指南面向服务器部署。`docker-compose.yml` 只包含 `frontend`（Vue）与 `backend`（Node.js）两个服务，不内置 MySQL，生产环境直接连接已有 MySQL。

### 1. 环境要求

- Docker Engine 20.10+，Docker Compose v2（使用 `docker compose` 命令）。
- MySQL 8 数据库（服务器已有，或本地测试时用 `docker-compose.dev.yml` 临时启动）。
- 服务器与数据库之间 3306 端口可达，数据库账号允许远程连接（如 `user@'%'`）。

### 2. 配置环境变量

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

### 3. 构建并启动

```bash
# 首次部署 / 更新代码后
docker compose up -d --build

# 查看状态
docker compose ps
```

后端容器启动时会自动创建 `device` / `category` 表（需数据库账号有建表权限）；已有表不会重建，缺列时请参考“常见问题”。

### 4. 验证部署

- 前端首页（公开查询）：`http://<服务器IP>:8080/?SN=WA0001CTB`
- 后台登录：`http://<服务器IP>:8080/admin/login`
- 健康检查：`http://<服务器IP>:8080/api/health`

### 5. 绑定域名与 HTTPS（可选）

1. 在防火墙/安全组放行 `FRONTEND_PORT`，或将域名解析到服务器。
2. 使用宿主机 Nginx 反向代理到 `http://127.0.0.1:8080`（容器内的 `/api` 已由前端 Nginx 转发到后端，宿主机只需透传）。
3. 使用 certbot 等工具为域名签发 HTTPS 证书。

### 6. 更新发布

```bash
# 用新代码替换后重新构建，容器自动重建
docker compose up -d --build

# 如需清理旧镜像
docker image prune -f
```

前端静态资源带 7 天缓存（`/assets/`），发布后浏览器需强制刷新（`Ctrl+F5`）才能看到新样式。

### 7. 常用命令

```bash
docker compose logs -f backend      # 后端日志
docker compose logs -f frontend     # 前端日志
docker compose restart              # 重启服务
docker compose down                 # 停止（数据卷保留）
```

### 8. 常见问题

- **连接数据库失败**：检查 `.env` 的 `MYSQL_*` 配置；确认数据库账号允许远程连接（`user@'%'`）；确认服务器防火墙/安全组放行 3306 端口。
- **后端报“表不存在”或字段缺失**：确认账号有建表权限；已有 `device` 表缺少 `STATUS` 列时手动执行：
  ```sql
  ALTER TABLE device ADD COLUMN STATUS TINYINT NOT NULL DEFAULT 1;
  ```
- **端口被占用**：修改 `.env` 中的 `FRONTEND_PORT` 后重新 `docker compose up -d`。
- **更新后页面样式没变化**：浏览器缓存导致，强制刷新（`Ctrl+F5`）。
- **后台接口 401**：`JWT_SECRET` 被修改后，清空浏览器 `localStorage` 重新登录。

## 环境变量

见 `.env.example`，主要包含：

- `MYSQL_HOST` / `MYSQL_PORT` / `MYSQL_DATABASE` / `MYSQL_USER` / `MYSQL_PASSWORD`
- `JWT_SECRET`
- `ADMIN_USER` / `ADMIN_PASS`

## API 设计

- `POST /api/auth/login`
- `GET /api/devices/:sn`
- `GET /api/admin/devices`
- `GET /api/admin/devices/export`（导出 CSV，支持当前筛选参数；传 `ids` 时导出选中项）
- `POST /api/admin/devices/import`（批量导入，需按导入模板提供数据）
- `POST /api/admin/devices`
- `PUT /api/admin/devices/:id`
- `DELETE /api/admin/devices/:id`
- `GET /api/admin/categories`
- `POST /api/admin/categories`
- `PUT /api/admin/categories/:name`
- `DELETE /api/admin/categories/:name`

## License

MIT
