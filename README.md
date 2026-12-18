# 境筑门窗 JINGZHU · 系统门窗营销官网 + 3D 实时报价 + 内容后台

一个可直接上线的门窗品牌营销网站：漂亮现代的品牌首页、可拖拽的 3D 门窗配置器、按尺寸/扇数/开向/材质逐项计算的透明报价，以及可管理产品、场景、价格与客户询盘的后台。

> 当前演示地址（本机运行中）：<http://127.0.0.1:3000>  
> 管理后台：<http://127.0.0.1:3000/admin>  
> 初始管理员：`admin` / `JZ@2026admin`（首次登录后请立即在「站点设置 → 修改登录密码」中修改）

![首页首屏](docs/screenshots/01-home-hero.png)

---

## 一、已实现的功能

### 1. 品牌营销官网（前台 `/`）
- 首屏：深色高级感场景图 + 主副标题 + 双 CTA + 悬浮报价示例卡 + 品牌数据。
- 产品系列：按 推拉门 / 平开窗 / 推拉窗 筛选，产品卡片、卖点、规格参数弹窗，一键带入 3D 配置器。
- 3D 在线配置器：核心模块，详见下文。
- 场景灵感：按客厅 / 餐厨 / 卧室 / 书房 / 阳台筛选，大图弹窗，点击「预约同款设计」自动回填联系表单。
- 工艺细节：玻璃结构层次可视化、性能指标、型材壁厚与质检工序数据。
- 服务流程、业主口碑、预约量尺表单、页脚导航与 ICP 备案位。
- 全站响应式：桌面端、平板、手机三套断点适配；移动端抽屉导航。
- 滚动淡入、按需 3D 渲染、`prefers-reduced-motion` 适配。

### 2. 3D 实时配置器 + 精确计价
- 三类产品：**推拉门**（落地）、**推拉窗**（带窗台）、**平开窗**（带窗台）。
- 可调参数：
  - 洞口宽度、高度（滑杆 + 直接输入毫米，范围由后台型号决定）。
  - 扇数：推拉类 2–4 扇；平开窗 1–3 扇。
  - 开启方向：推拉类 向左 / 向右 / 双向对开（仅 4 扇）；平开窗 内开 / 外开 / 内开内倒。
  - 轨道：2 轨 / 3 轨（仅推拉类）。
  - 玻璃配置、型材颜色、五金配置、纱窗、是否含安装。
  - 扇数、开向、轨道之间自动联动与禁用：例如切换为 3 扇时，「双向对开」按钮置灰并自动回到合法方向。
- 3D 表现（纯 Three.js，程序化场景，无外部 HDR/贴图依赖）：
  - 推拉门/窗：按扇数与轨道分层，真实平移开合；支持「开合演示」滑杆与自动演示。
  - 平开窗：内开 / 外开绕合页旋转；内开内倒展示顶部内倒。
  - 视角：45° / 正面 / 俯视，支持鼠标/触摸拖拽旋转与滚轮缩放。
  - 颜色、玻璃色与通透度、扇数、尺寸实时更新；尺寸变化自动重新取景。
  - 画布离开视口自动暂停渲染，画面静止时按需渲染（省电、低配设备更流畅）。
  - WebGL 不可用时显示降级提示，报价计算不受影响。
- 实时预估价：
  - 每一项费用逐条列出（基础框架、扇数费、玻璃/颜色/五金/纱窗升级、轨道、开向、超宽/超高、安装）。
  - 最低计费面积、单扇最低计费面积、活动折扣、折后均价。
  - 点击「获取此方案报价」填写称呼/电话/城市后提交，服务端会用同一套计价引擎重新计算并保存快照与报价单号（`JZ` + 日期 + 4 位序号）。

### 3. 内容管理后台（`/admin`）
- **概览**：新线索、累计询盘、报价单数量与金额、近 7 天询盘柱状图、最新询盘、快捷入口。
- **产品管理**：新增/编辑/删除、上传或填写图片、一句话卖点、角标、参考价与单位、关联 3D 计价型号、产品卖点（每行一条）、规格参数（`名称: 参数值`）、排序、上架/下架。
- **场景案例**：新增/编辑/删除、图片上传、空间分类、风格标签、描述、排序。
- **价格规则**：
  - 全局：活动名称、折扣百分比（例如 95 即 95 折）、安装费单价。
  - 每个计价型号：基础价/㎡、每扇费用、最低计费面积、单扇最低计费面积、宽高范围、可选扇数/开向/轨道、轨道与开向加价、超宽/超高阈值与加价；可新增、移除型号。
  - 选项表：玻璃、颜色（色板 + 色值）、五金、纱窗；可增删、改名、改加价。
  - 保存后前台配置器即时生效；仍被产品关联的型号不能删除；非法配置（范围颠倒、折扣过低、重复 ID 等）会给出明确错误。
- **询盘与报价**：按状态/类型/关键词筛选，查看 3D 方案快照与逐项报价，修改跟进状态（新线索/已联系/已成单/已流失）、内部备注，导出当前列表 CSV（带防公式注入处理）。
- **站点设置**：品牌名/英文名/标语/公告条、首屏文案与背景图、品牌数据、联系方式、页脚与 ICP；修改登录密码（修改后其他设备会话立即失效）。
- **图片上传**：支持 JPG / PNG / WebP / GIF，单张 ≤ 6MB，服务端校验真实文件头并随机改名，存储在 `data/uploads/`。
- **登录安全**：bcrypt 密码哈希、随机会话令牌（数据库只存哈希）、HttpOnly + SameSite=Lax Cookie、登录失败限流（10 分钟 8 次）、写请求同源校验。上线 HTTPS 后可设置 `COOKIE_SECURE=1`。

![管理后台概览](docs/screenshots/05-admin-dashboard.png)

![价格规则编辑](docs/screenshots/06-admin-pricing.png)

![移动端 3D 配置器](docs/screenshots/07-mobile.png)

![报价单提交弹窗](docs/screenshots/04-quote-modal.png)

---

## 二、快速启动

### 方式 A：Windows 双击启动（推荐给当前电脑）
项目已内置 Windows x64 便携 Node 运行时（`runtime/node/`，v24.22.3），无需单独安装 Node：

1. 双击项目根目录的 **`start.cmd`**。
2. 浏览器打开 <http://127.0.0.1:3000>。
3. 管理后台 <http://127.0.0.1:3000/admin>，账号 `admin` / `JZ@2026admin`。

`start.cmd` 会优先使用 `runtime\node\node.exe`，否则回退到系统 `node`，并自动读取 `.env`。

### 方式 B：命令行
```powershell
# 使用内置 Node 直接启动（Windows PowerShell）
$env:PORT = "3000"
.\runtime\node\node.exe --env-file-if-exists=.env server/index.js --prod

# 或系统已安装 Node 22.5+ 与 pnpm 时
pnpm install
pnpm build
pnpm start
```

### 方式 C：Docker（推荐远程部署）
项目已提供 [Dockerfile](Dockerfile) 与 [docker-compose.yml](docker-compose.yml)，npm/pnpm 默认走阿里云 npmmirror，apt 源指向阿里云镜像。在安装了 Docker 的服务器上：

```bash
docker compose up -d --build
docker compose logs -f web
```

详细说明（镜像源、持久化、备份、Nginx 反代）见下文「七、部署到服务器 → Docker 部署」。

### 开发模式（改前端代码热更新）
```bash
pnpm install
pnpm dev          # Express + Vite 中间件（HMR），默认 http://127.0.0.1:3000
```
> Node 版本要求：**≥ 22.5**（项目使用内置 `node:sqlite`，无需安装数据库）；推荐 Node 24 LTS。  
> 当前机器没有全局 Node/pnpm 时，可使用 `runtime\node\node.exe` 配合 DSH 自带的 pnpm，或直接使用 `start.cmd`。

### 环境变量
复制 `.env.example` 为 `.env` 后按需修改（项目根目录已提供一份可用的 `.env`）：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `3000` | 监听端口 |
| `HOST` | `127.0.0.1` | 监听地址；公网服务器可设 `0.0.0.0`（建议放在 Nginx 后） |
| `DATA_DIR` | `./data` | 数据根目录（SQLite 与上传图片） |
| `DB_PATH` | `<DATA_DIR>/app.db` | SQLite 文件路径 |
| `UPLOADS_DIR` | `<DATA_DIR>/uploads` | 后台上传图片存储目录 |
| `ADMIN_USERNAME` | `admin` | 首次建库时的管理员账号 |
| `ADMIN_PASSWORD` | `JZ@2026admin` | 首次建库时的管理员密码（仅首次生效） |
| `COOKIE_SECURE` | 未设置 | HTTPS 部署时设为 `1`，登录 Cookie 仅走加密连接 |
| `TRUST_PROXY` | 未设置 | 部署在可信 Nginx 反向代理后设为 `1`，限流按真实客户端 IP 生效 |
| `HOST_PORT` | `3000` | 仅 Docker Compose 使用：宿主机映射端口，如 `127.0.0.1:3000` |
| `NODE_IMAGE` | `node:24-bookworm-slim` | 仅 Docker Compose 使用：基础镜像，可换成镜像加速地址 |
| `NPM_REGISTRY` | `https://registry.npmmirror.com` | 仅 Docker 构建使用：npm/pnpm 源 |

> 修改 `.env` 中的 `ADMIN_PASSWORD` **只会影响尚未初始化管理员的数据库**。已有数据库请在后台「站点设置」里改密码。

---

## 三、后台使用指南

### 1. 登录与改密
访问 `/admin` → 未登录会跳到 `/admin/login`。首次登录后进入 **站点设置 → 修改登录密码**。新密码至少 8 位且同时包含字母和数字。

### 2. 换成自己的产品图与场景图
1. 进入 **产品管理** 或 **场景案例**，点击对应项的编辑按钮。
2. 在「产品图片 / 场景图片」处点击 **上传本地图片**（或直接填图片地址）。
3. 保存后返回官网即可看到新图片。
4. 首屏背景图、品牌配图在 **站点设置 → 首屏与品牌图** 中替换。

图片规格建议：
- 首屏背景：1920 × 1080 以上横图，左侧略暗，方便白色文字叠加。
- 产品图：4:3 横图，建议 1200 × 900 以上。
- 场景图：16:10 或 3:2 横图，建议 1600 × 1000 以上。
- 后台上传限制 6MB；更大图片建议先压缩。

> 当前演示图片全部是项目内置 3D 场景渲染生成的占位图（`public/seed/*.jpg`），没有使用参考站点的 Logo、照片、文案或代码。参考站点（`yjjrj.com`、`windoorshome.top`）仅用于确认“门窗展示 + 3D/报价 + 后台管理”的方向。

### 3. 修改价格
进入 **价格规则**：
- 「云境 · 极窄系统推拉门」基础价 `980 元/㎡`，每扇 `380 元`，最低计费面积 `2㎡`；
- 全局活动 95 折、安装 `80 元/㎡`；
- 玻璃/颜色/五金/纱窗加价都在下方选项表中；
- 修改后点击右上角或底部 **保存价格配置**。
- 前台配置器的预估价与《提交方案》时服务端重新计算的正式报价使用同一份 `shared/pricing.js` 引擎，保证一致。
- 型号 `id` 内部使用；修改名称/价格不会影响历史询盘里的方案快照。

### 4. 处理客户线索
- 客户提交 3D 方案后，在 **询盘与报价** 中会看到 `JZ` 开头的报价单；预约量尺留言为 `LX` 开头。
- 点击「查看详情」可看客户选择的产品、尺寸、扇数/开向/轨道、玻璃/颜色/五金/纱窗与逐项费用。
- 修改状态与备注后「保存跟进状态」；支持按状态、类型、关键词筛选；可导出当前筛选结果为 CSV。
- 线索数据保存在 `data/app.db`，请定期备份 `data/` 整个目录。

---

## 四、计价规则说明

计费面积：

```text
实际面积 = (宽 mm / 1000) × (高 mm / 1000)
计费面积 = max(实际面积, 型号最低计费面积, 单扇最低计费面积 × 扇数)
```

费用行（四舍五入到元）：

| 费用项 | 计算方式 |
| --- | --- |
| 基础框架与标配玻璃 | 计费面积 × 基础价/㎡ |
| 扇数配置费 | 扇数 × 每扇费用 |
| 玻璃升级 | 计费面积 × 玻璃加价/㎡ |
| 颜色工艺 | 计费面积 × 颜色加价/㎡ |
| 五金升级 | 扇数 × 五金加价/扇 |
| 纱窗增配 | 计费面积 × 纱窗加价/㎡ |
| 轨道升级 | 型号设置的 2/3 轨加价 |
| 开向工艺 | 型号设置的开向加价（双向对开、内开内倒等） |
| 超宽 / 超高加价 | 宽/高超过阈值时加收固定金额 |
| 上门安装与调试 | 计费面积 × 全局安装费单价（可取消勾选） |

合计：

```text
小计 = 所有费用行之和
优惠金额 = round(小计 × (100 - 折扣百分比) / 100)
预估总价 = 小计 - 优惠金额
折后均价 = round(预估总价 / 计费面积)
```

校验规则：宽/高必须为范围内整数毫米；扇数、开向、轨道、玻璃/颜色/五金/纱窗必须属于该型号与当前选项；「双向对开」仅允许 4 扇；非法配置前后端都会拒绝并提示。

---

## 五、目录结构

```text
zhuangxiu/
├─ start.cmd / start.sh        # 生产启动脚本（Windows 优先使用内置 Node）
├─ Dockerfile                  # 多阶段生产镜像（阿里云 npm / apt 源）
├─ docker-compose.yml          # 一键构建启动 + 数据卷 + 健康检查
├─ .dockerignore / .npmrc      # 构建上下文排除 / 阿里云 npmmirror
├─ .env.example / .env         # 环境变量示例 / 当前配置（.env 不提交）
├─ runtime/node/               # Windows x64 便携 Node v24.22.3（开箱即用，不提交）
├─ shared/pricing.js           # ★ 前后端共用的计价引擎与严格校验
├─ server/
│  ├─ index.js                 # HTTP 服务入口（开发时挂 Vite 中间件，生产托管 dist）
│  ├─ app.js                   # API、鉴权、上传、CRUD、询盘、设置
│  ├─ db.js                    # node:sqlite 建表与首次种子数据
│  └─ seedData.js              # 默认产品/场景/价格/站点文案
├─ src/
│  ├─ pages/Home.jsx           # 品牌官网首页
│  ├─ pages/RenderLab.jsx      # /render 内部渲染页（用于生成占位图）
│  ├─ components/              # Header/Footer/Configurator/Showroom3D/Modal 等
│  ├─ three/showroom.js        # ★ Three.js 样板间与门窗开合动画
│  ├─ admin/                   # 登录、布局、仪表盘、产品/场景/价格/询盘/设置
│  ├─ styles/                  # base / home / configurator / admin 样式
│  └─ lib/                     # API 客户端、格式化、视觉映射
├─ tests/                      # Node 原生测试：pricing.test.js + api.test.js
├─ scripts/
│  ├─ generate-seed-images.mjs # 通过 /render 批量生成占位渲染图
│  └─ e2e.mjs                  # Playwright 端到端验收（自启隔离服务器 + 临时库）
├─ public/seed/                # 占位渲染图（产品/场景/首屏）
├─ public/fonts/               # Manrope、Cormorant Garamond（本地字体）
├─ dist/                       # Vite 生产构建产物
├─ data/                       # SQLite 数据库与后台上传文件（运行时生成）
└─ docs/screenshots/           # 界面验收截图
```

---

## 六、测试与验收

```powershell
# 使用内置 Node 运行单元/接口测试（24 项）
.\runtime\node\node.exe --test tests/pricing.test.js tests/api.test.js

# 端到端浏览器验收（需先 pnpm build 或已有 dist；依赖 Chrome/Edge）
$env:Path = "$PWD\runtime\node;$env:Path"
pnpm build
pnpm e2e
```

已覆盖并通过：
- 计价：6 个型号默认配置、扇数/开向/轨道/玻璃/颜色/五金/纱窗/安装/超尺寸/折扣、最低计费面积、非法配置校验。
- 接口：公共站点数据、报价、报价单/留言提交、管理端鉴权、产品/场景 CRUD、站点设置、价格规则即时生效与非法价格拒绝、型号引用保护、图片上传校验、询盘筛选/跟进/删除、改密与会话失效、同源校验、未知接口 404。
- 浏览器端到端：桌面与移动端首页、产品筛选与弹窗、3D 配置器联动与视角/自动演示、报价提交成功、场景筛选与预约回填、预约提交、移动端菜单与配置器、后台登录、概览、产品新增（含上传）/编辑/上下架/删除、价格修改生效与还原、询盘详情/状态/筛选/删除、站点设置保存与还原。

E2E 默认会启动一个**隔离的临时数据库**并在结束后清理，不会污染正式数据；若想针对正在运行的站点执行，可设置 `E2E_BASE_URL=http://127.0.0.1:3000` 与 `E2E_ADMIN_PASSWORD=...`（注意会在该站点创建并删除测试数据）。Chrome 路径可用 `CHROME_PATH` 指定。

---

## 七、部署到服务器

### 1. Docker 部署（推荐远程上线，已配置阿里云源）

镜像为多阶段构建（`deps → build → prod-deps → runtime`）：运行阶段只保留 `express / multer / bcryptjs` 三个生产依赖、`dist/` 静态产物与服务端代码，以非 root 用户 `node` 运行，并内置 `/api/health` 健康检查。

```bash
# 在服务器项目根目录
# 首次部署前，可在 .env 中修改 ADMIN_PASSWORD / COOKIE_SECURE / TRUST_PROXY / HOST_PORT
docker compose up -d --build
docker compose logs -f web
curl http://127.0.0.1:3000/api/health
```

- 访问 `http://服务器IP:3000`；若放在 Nginx 后面，建议把 `.env` 的 `HOST_PORT` 设为 `127.0.0.1:3000`，不直接对公网开放 3000。
- 数据持久化：命名卷 `zhuangxiu-data` 挂载到容器 `/app/data`（SQLite 数据库 + 后台上传图片）。`docker compose down` 不删除数据；**`docker compose down -v` 会删除数据卷，请先备份**。
- 备份数据卷示例：
  ```bash
  docker run --rm -v zhuangxiu-data:/data -v "$PWD:/backup" node:24-bookworm-slim \
    tar czf /backup/zhuangxiu-data-$(date +%Y%m%d).tar.gz -C /data .
  ```
- 首次启动会按环境变量 `ADMIN_USERNAME` / `ADMIN_PASSWORD` 创建管理员（默认 `admin` / `JZ@2026admin`）。数据卷已初始化后再改环境变量不会改变已有密码，请在后台「站点设置」里修改。
- 不使用 Compose 也可以：
  ```bash
  docker build -t zhuangxiu:latest .
  docker run -d --name zhuangxiu-web --restart unless-stopped \
    -p 127.0.0.1:3000:3000 -v zhuangxiu-data:/app/data \
    -e ADMIN_PASSWORD='请换成强密码' -e COOKIE_SECURE=1 -e TRUST_PROXY=1 \
    zhuangxiu:latest
  ```
- 更新版本：`git pull && docker compose up -d --build`（数据卷保持不变）。

**阿里云源说明**

1. **npm / pnpm**：`.npmrc` 与 Dockerfile 默认使用阿里云 npmmirror `https://registry.npmmirror.com`。如需切换，在 `.env` 设置 `NPM_REGISTRY=...`（Compose 会作为 build-arg 传入）或 `docker build --build-arg NPM_REGISTRY=... -t zhuangxiu .`。
2. **Debian apt**：Dockerfile 已将 `/etc/apt/sources.list.d/debian.sources`（或 `sources.list`）中的 `deb.debian.org` / `security.debian.org` 替换为 `https://mirrors.aliyun.com`，后续在镜像中安装系统包会走阿里云源。
3. **基础镜像 / Docker Hub 加速**：在宿主机配置阿里云容器镜像服务提供的专属加速地址：
   ```json
   // /etc/docker/daemon.json
   {
     "registry-mirrors": ["https://<你的加速器ID>.mirror.aliyuncs.com"]
   }
   ```
   执行 `systemctl daemon-reload && systemctl restart docker` 后重新构建。也可以先用 `docker tag` 把已拉取的 `node:24-bookworm-slim` 改成私有镜像仓地址，再用 `NODE_IMAGE=<镜像地址> docker compose up -d --build`；或离线导入基础镜像后构建。

### 2. 环境要求
- Node.js **≥ 22.5**（推荐 24 LTS；Windows 可直接用 `runtime/node`，Linux 用系统 Node；Docker 镜像内置 Node 24）
- 构建阶段需要 pnpm 10/11；`dist/` 是纯静态构建产物，构建后可仅部署 Node + 生产依赖（`express`、`multer`、`bcryptjs`）。
- SQLite 为文件型数据库，无需额外安装 MySQL；图片和数据库都在 `data/`，备份/迁移只需复制该目录。

### 3. 在服务器上直接构建与启动（不使用 Docker）
```bash
# 首次部署
pnpm install --frozen-lockfile
pnpm build
export HOST=127.0.0.1 PORT=3000 COOKIE_SECURE=1
export ADMIN_PASSWORD='请换成强密码'
node --env-file-if-exists=.env server/index.js --prod
```
生产环境建议用 `pm2` 或 systemd 守护，并把 `HOST` 设为 `127.0.0.1`，由 Nginx 反向代理并启用 HTTPS。`server/index.js` 在生产模式下会直接托管 `dist/` 与 `/uploads/`，无需单独的静态服务器。

### 4. Nginx 反向代理示例
```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.com;
    ssl_certificate     /path/fullchain.pem;
    ssl_certificate_key /path/privkey.pem;

    client_max_body_size 8m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```
- 启用 HTTPS 后设置 `COOKIE_SECURE=1`；同时设置 `TRUST_PROXY=1`（仅在可信反代后开启），让登录与询盘限流按真实客户端 IP 生效。
- 反向代理需保留 `Host` 头，后台的同源写请求校验依赖它。
- 不要把 `data/`、`.env` 暴露为静态目录；它们不在 `dist/` 中。

### 5. 上线前替换清单
- 站点设置：品牌名、Logo 文案（如需图形 Logo 可替换 `public/favicon.svg` 与 `src/components/Logo.jsx`）、电话 `400-888-6688`、邮箱 `hello@jingzhu.cn`、地址、微信顾问号、ICP 备案号 `冀ICP备2026XXXXXX号`、版权文案。
- 首屏与产品的「10 年质保 / 600+ 项目 / 2.8 万家庭 / 32 道质检」与业主评价「林女士/周先生/陈女士」为演示营销文案，请替换为真实可核验的数据与评价。
- 换掉 `public/seed/` 的占位渲染图（或在后台直接上传）。
- 修改初始管理员密码，并按需调整 `ADMIN_USERNAME` 之外的后台访问控制（例如用 Nginx 对 `/admin` 额外做 IP 白名单）。
- 根据实际城市与运输政策调整安装费、折扣与各型号价格。

---

## 八、设计取舍与已知边界

1. **3D 场景是程序化“样板间”风格**：为了离线可用、零版权素材依赖，墙面、天空、绿植、边柜、木地板都是代码生成，不是照片级 PBR 渲染。它的价值在于实时展示洞口比例、扇数、开向、轨道层次与颜色/玻璃搭配；后续如需照片级效果，可在保持配置/报价逻辑不变的前提下替换 `src/three/showroom.js` 或在场景区使用真实实景图。
2. **3D 支持三种类型**：推拉门、推拉窗、平开窗。没有做阳光房、提升窗、折叠门等复杂结构；后台价格规则中新增自定义型号时，3D 会按所选类型 + 尺寸 + 扇数 + 开向 + 轨道渲染（不区分不同系列的型材断腔细节）。
3. **报价是预估价**：不包含运输距离、楼层搬运、异形洞口、拆旧、特殊玻璃等现场因素；提交后由顾问复尺确认，正式报价以合同为准（页面上已明确说明）。
4. **后台是单管理员模型**：适合门店/小团队使用；如要多账号、角色权限、操作审计日志，可在现有 `admins`/`sessions` 表基础上扩展。
5. **支付、微信扫码登录、短信验证码、地图、在线客服 SDK 未接入**；预约和报价通过表单留资，电话/微信/邮箱在站点设置中维护。
6. **验证码与反垃圾**：公共提交有 IP 限流与字段校验，但未接第三方验证码；公网高流量场景建议在 Nginx/网关层再加限流或人机校验。
7. **字体**：`Manrope` 与 `Cormorant Garamond` 的拉丁字符子集随项目本地托管（SIL OFL），不请求 Google Fonts；中文使用系统字体（PingFang SC / Microsoft YaHei 等）。

---

## 九、第三方与许可
- 运行时：Node.js v24.22.3（MIT，Windows 便携包已放入 `runtime/node/`）。
- 主要依赖：React 19、React Router 7、Three.js 0.171、Express 4、Multer、bcryptjs、lucide-react、Vite 6。
- 字体：Manrope、Cormorant Garamond（SIL Open Font License）。
- 所有占位渲染图由本项目内置 3D 场景生成；没有打包参考站点的图片、Logo、页面源码或商标。
