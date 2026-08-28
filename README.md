# Wxuann QR Service

![](docs/hero.svg)

设备资产扫码查询与后台管理系统：每件资产一个二维码，扫码即可查看详情（TAG、登记时间、备注与自定义字段）；遗失上报、找回办结全程留痕，每次操作自动记录系统日志。SN 全局唯一、二维码保持不变，资产内容可随时修改，实现动态可变的资产管理。

前端 Vue 3 + Vite + TypeScript，后端 Node.js + Express + TypeScript，数据库 MySQL 8，前后端分离，支持 Docker Compose 一键部署，镜像发布至 Docker Hub。

## 截图展示

### 查询页

![](https://wxuann-1302199533.cos.ap-guangzhou.myqcloud.com/img/20260820110920096.png)

### 总览

![](https://wxuann-1302199533.cos.ap-guangzhou.myqcloud.com/img/20260820110920102.png)

### 资产列表

![](https://wxuann-1302199533.cos.ap-guangzhou.myqcloud.com/img/20260820110920101.png)

### 遗失资产处理

![](https://wxuann-1302199533.cos.ap-guangzhou.myqcloud.com/img/20260820110920100.png)

### 类别管理

![](https://wxuann-1302199533.cos.ap-guangzhou.myqcloud.com/img/20260820110920098.png)

### 网站设置

![](https://wxuann-1302199533.cos.ap-guangzhou.myqcloud.com/img/20260820110920097.png)

## 特色

- **通知稳定性与弹窗防呆（V2.3.1）**：修复 WebHook 域名解析异常导致通知方式无法保存、遗失通知因模板字段缺失不发送的问题；所有弹窗增加防误关保护（在弹窗内拖选文字滑到空白处不再误关）；后台设置仅在点击「保存设置」后才写入生效。
- **遗失通知系统（V2.3.0）**：资产标记为遗失时自动推送通知（邮箱 / WebHook，同一类型可配置多条并单独启停），WebHook 支持 application/json 与 multipart/form-data、自定义 Header 与一键测试发送；查询页“联系失主”的短信 / 邮件内容支持 {{SN}}、{{TAG}}、{{TYPE}}、{{LOST_TIME}} 等 Liquid 风格占位符模板，均在「网站管理」页可视化配置（邮箱经 SMTP 网关真实发送，未配置时模拟；短信无网关，仅提供模板不真实发送）。
- **系统日志（V2.2.0）**：添加、修改、删除、丢失、找回、办结、导入、批量等每次操作自动留痕，彩色图标区分日志类型，支持关键字与类型筛选、详情查看。
- **遗失资产闭环管理**：查询页“上报拾到”自动生成待办 → 后台办结并恢复登记，同一资产可保留多次遗失记录；控制中心支持弹窗直接办结。
- **控制中心总览**：统计卡片（资产总数 / 已登记 / 遗失）、近 12 个月资产数量趋势、实时动态、遗失资产待办与最近办结、类别占比、最近登记资产一览。
- **加载 / 空 / 错误状态（V2.2.0）**：查询页、资产列表、遗失资产、系统日志等页面统一旋转加载指示器与空状态、错误状态样式，加载失败可一键重试。
- **遗失时间轴（V2.2.0）**：遗失资产详情弹窗以“登记丢失 → 待取回 → 已办结”纵向时间轴呈现办理进度，灰 / 蓝 / 绿状态色一目了然。
- **高效批量操作**：Excel / CSV 批量导入（单次上限 5000 行）与导出（单次上限 20000 行），自动分配 ID 与 SN、自动校验类别识别码。
- **安全加固**：JWT 鉴权、SQL 全参数绑定、公开接口限流、丢失资产冻结保护（禁止修改 / 删除 / 改类别）、管理员密码在线修改（scrypt 哈希）。

## 工作原理

### 遗失闭环

1. 查询页点击“我捡到了这件物品”，系统创建遗失记录并将资产标记为丢失。
2. 资产标记为丢失的同时，系统按“通知管理”配置自动推送通知（邮箱经 SMTP 网关真实发送、未配置时模拟；WebHook 为真实 HTTP 推送；短信无网关，不自动发送）。
3. 后台“遗失资产”出现待办，控制中心面板同步提示；弹窗内或列表页可直接办结。
4. 办结后记录留存（同一资产多次遗失全部保留），资产自动恢复为已登记。

### 系统日志

每次操作（添加 / 修改 / 删除 / 丢失 / 找回 / 办结 / 导入 / 批量）自动写入 `operation_log` 表，后台“系统日志”按时间倒序展示，支持关键字与日志类型筛选，详情可查看具体变动说明。

### 通知与联系配置（V2.3.1）

- **联系失主模板**：查询页“上报拾到”弹窗中的短信 / 邮件内容可在「网站管理 → 联系失主」配置模板，`{{SN}}`、`{{TAG}}`、`{{TYPE}}`、`{{NOTE}}`、`{{LOST_TIME}}` 等占位符发送时自动替换。
- **通知管理**：资产标记为遗失时，按「网站管理 → 通知管理」中的通知项自动推送（邮箱 / WebHook 均可配置多条并单独启用 / 停用）；WebHook 支持 GET/POST/PUT/PATCH、application/json 与 multipart/form-data、自定义 Header，可一键测试发送。
- **SMTP 网关**：配置后邮箱通知与测试邮件才会真实发送；未配置时仅生成预览 / 模拟发送（后端日志可见）。短信当前无网关，仅提供模板渲染。

## 快速开始

面向服务器部署，`docker-compose.yml` 仅包含 `frontend` 与 `backend`，直接连接已有 MySQL：

```bash
cd public
cp .env.example .env   # 填写数据库、JWT_SECRET、后台账号
docker compose pull    # 或 docker compose up -d --build 本地构建
docker compose up -d --no-build
```

- 公开查询页：`http://<服务器IP>:8080/?SN=WA0001CTB`
- 后台登录：`http://<服务器IP>:8080/admin/login`
- 健康检查：`http://<服务器IP>:8080/api/health`

## 技术栈

- 前端：Vue 3 + Vite + TypeScript + Vue Router，Nginx 托管静态文件并反向代理 `/api`。
- 后端：Node.js + Express + TypeScript，提供 REST JSON API。
- 数据库：MySQL 8（`device`、`lost_record`、`category`、`website_setting`、`operation_log`）。
- 部署：Docker Compose（`frontend` + `backend`），Docker Hub 镜像 `wxuann/qrassets-frontend`、`wxuann/qrassets-backend`。

## 目录结构

```text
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
├── docs/                   # README 图片资源
├── docker-compose.yml      # 生产部署：frontend + backend
├── docker-compose.dev.yml  # 本地开发：额外启动 MySQL
└── .env.example            # 环境变量模板
```

## 部署指南

### 环境要求

- Docker Engine 20.10+，Docker Compose v2（使用 `docker compose` 命令）。
- MySQL 8 数据库（服务器已有，或本地测试时通过 `docker-compose.dev.yml` 临时启动）。
- 数据库账号允许远程连接（如 `user@'%'`），服务器与数据库之间 3306 端口可达。

### 初始化数据库

后端启动时会自动创建全部五张表（`device`、`category`、`lost_record`、`website_setting`、`operation_log`，幂等执行），一般无需手工建表：

- 本地测试：使用 `docker-compose.dev.yml` 启动 MySQL，首次启动自动执行 `docker/mysql/init/01-init.sql`。
- 独立 MySQL 环境：也可手动执行初始化脚本：

```bash
mysql -h <host> -u <user> -p < docker/mysql/init/01-init.sql
```

### 配置环境变量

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

### 启动服务

```bash
# 方式一：从 Docker Hub 拉取镜像（快速启动）
docker compose pull
docker compose up -d --no-build

# 方式二：本地源码构建
docker compose up -d --build

# 查看状态
docker compose ps
```

### 绑定域名与 HTTPS（可选）

1. 在防火墙 / 安全组放行 `FRONTEND_PORT`，并将域名解析到服务器。
2. 使用宿主机 Nginx 反向代理到 `http://127.0.0.1:8080`（容器内 `/api` 已由前端 Nginx 转发到后端，宿主机只需透传）。
3. 使用 certbot 等工具为域名签发 HTTPS 证书。

### 更新发布

```bash
docker compose up -d --build   # 用新代码重新构建
docker image prune -f          # 清理旧镜像
```

前端 `/assets/` 静态资源带哈希与 30 天 immutable 长缓存，发布后浏览器需强制刷新（`Ctrl+F5`）。

### 常用命令

```bash
docker compose logs -f backend      # 后端日志
docker compose logs -f frontend     # 前端日志
docker compose restart              # 重启服务
docker compose down                 # 停止服务（数据卷保留）
```

### 常见问题

- **连接数据库失败**：检查 `.env` 中 `MYSQL_*` 配置；确认数据库账号允许远程连接（`user@'%'`）；确认防火墙 / 安全组放行 3306 端口。
- **后端报字段缺失**：数据库账号需具备建表 / 变更权限；必要时执行 `docker/mysql/init/01-init.sql` 初始化全部表。
- **已有 `device` 表缺列**（如 `STATUS`）：手动补列：
  ```sql
  ALTER TABLE device ADD COLUMN STATUS TINYINT NOT NULL DEFAULT 1;
  ```
- **端口被占用**：修改 `.env` 中 `FRONTEND_PORT` 后重新 `docker compose up -d`。
- **更新后页面样式没变化**：浏览器缓存导致，强制刷新（`Ctrl+F5`）。
- **后台接口返回 401**：`JWT_SECRET` 被修改后，清空浏览器 `localStorage` 并重新登录。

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

## License

[GNU GPL-3.0](LICENSE)