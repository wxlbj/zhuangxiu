# syntax=docker/dockerfile:1
# 境筑门窗 · 生产镜像（多阶段构建，运行时仅保留服务端依赖与构建产物）
#
# 国内构建建议：
#   - npm / pnpm 使用阿里云 npmmirror（下方 NPM_REGISTRY，可用 --build-arg 覆盖）
#   - Docker Hub 镜像拉取慢时，可在宿主机 Docker daemon 配置阿里云容器镜像加速器，
#     或用 --build-arg NODE_IMAGE=你的镜像地址/node:24-bookworm-slim 替换基础镜像
#   - 如后续在此镜像中安装 Debian 软件包，下方已把 apt 源切换为 mirrors.aliyun.com

ARG NODE_IMAGE=node:24-bookworm-slim
ARG NPM_REGISTRY=https://registry.npmmirror.com

# ------------------------------------------------------------------ 构建工具层
FROM ${NODE_IMAGE} AS toolchain
ARG NPM_REGISTRY
ENV npm_config_registry=${NPM_REGISTRY}
# 可选：将 Debian apt 源指向阿里云（当前运行时不安装额外 apt 包，保留以便扩展）
RUN set -eux; \
    if [ -f /etc/apt/sources.list.d/debian.sources ]; then \
      sed -i \
        -e 's|http://deb.debian.org|https://mirrors.aliyun.com|g' \
        -e 's|http://security.debian.org|https://mirrors.aliyun.com|g' \
        /etc/apt/sources.list.d/debian.sources; \
    fi; \
    if [ -f /etc/apt/sources.list ]; then \
      sed -i \
        -e 's|http://deb.debian.org|https://mirrors.aliyun.com|g' \
        -e 's|http://security.debian.org|https://mirrors.aliyun.com|g' \
        /etc/apt/sources.list; \
    fi; \
    npm install -g pnpm@11.28.5 --registry=${NPM_REGISTRY}; \
    pnpm config set registry ${NPM_REGISTRY} --global; \
    npm cache clean --force

# ------------------------------------------------------------------ 安装依赖（含构建依赖）
FROM toolchain AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# ------------------------------------------------------------------ 构建前端
FROM deps AS build
WORKDIR /app
COPY index.html vite.config.js ./
COPY src ./src
COPY server ./server
COPY shared ./shared
COPY public ./public
RUN pnpm build

# ------------------------------------------------------------------ 仅保留生产依赖
FROM toolchain AS prod-deps
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# 使用扁平化 node_modules，避免跨阶段 COPY 时 pnpm 符号链接带来的路径问题
RUN pnpm install --prod --frozen-lockfile --ignore-scripts --config.node-linker=hoisted \
    && pnpm store prune

# ------------------------------------------------------------------ 运行时镜像
FROM ${NODE_IMAGE} AS runtime
ARG NPM_REGISTRY
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    DATA_DIR=/app/data \
    npm_config_registry=${NPM_REGISTRY}
WORKDIR /app

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY server ./server
COPY shared ./shared

# 数据目录（SQLite 数据库与后台上传图片）由 node 用户持有，供 VOLUME 持久化
RUN mkdir -p /app/data/uploads && chown -R node:node /app/data
USER node

EXPOSE 3000
VOLUME ["/app/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((r) => { if (!r.ok) process.exit(1); }).catch(() => process.exit(1));"

CMD ["node", "server/index.js", "--prod"]
