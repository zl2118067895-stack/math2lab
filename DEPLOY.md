# Math2Lab 零成本静态部署指南（Cloudflare Pages / Vercel / GitHub Pages）

Math2Lab 是**纯静态前端 PWA 应用**，无需任何服务器或数据库，直接通过 GitHub 仓库即可免费部署并自动开启 HTTPS（PWA 离线安装与 Service Worker 必需）。

---

## 0. 准备工作：推送到 GitHub

在项目根目录（`math2lab/`）执行：

```bash
git init
git add .
git commit -m "feat: initial Math2Lab PWA"
git branch -M main
git remote add origin https://github.com/<你的用户名>/math2lab.git
git push -u origin main
```

---

## 方案一：Cloudflare Pages（推荐，国内访问较稳且无限流量）

1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/) → 左侧 **Workers & Pages** → **Create** → 选择 **Pages** → **Connect to Git**。
2. 选择你的 `math2lab` 仓库，填写构建配置：
   - **Framework preset**：`Vite`
   - **Build command**：`npm run build`
   - **Build output directory**：`dist`
   - **Node version**（环境变量，可选）：`NODE_VERSION = 20`
3. 点击 **Save and Deploy**。约 1 分钟后即可获得 `https://<项目名>.pages.dev` 专属网址。
4. **SPA 路由回退已内置**：项目已包含 `public/_redirects`（`/* /index.html 200`），构建后自动复制到 `dist/_redirects`，在任意子路由（如 `/formulas`、`/practice`）刷新均不会 404。

---

## 方案二：Vercel（一键导入，速度极快）

1. 登录 [Vercel](https://vercel.com/) → **Add New…** → **Project** → 导入你的 GitHub `math2lab` 仓库。
2. Vercel 会自动识别 Vite 项目：
   - **Build Command**：`npm run build`
   - **Output Directory**：`dist`
3. 点击 **Deploy** 即可上线。
4. **SPA 路由回退已内置**：根目录 `vercel.json` 已配置全路径重写到 `/index.html` 与 `/sw.js` 的 `no-cache` 响应头，支持即时 PWA 更新且刷新不 404。

---

## 方案三：GitHub Pages（完全托管在 GitHub）

> 若部署到根域名（`<username>.github.io`），无需改路径；若部署到子路径（`<username>.github.io/math2lab/`），请在 `vite.config.ts` 中添加 `base: '/math2lab/'`。

1. 项目已内置 `public/404.html` 与 `index.html` 的无刷新还原脚本，避免刷新子页面报 404。
2. 本地构建 `npm run build` 后将 `dist/` 发布到 `gh-pages` 分支，或在仓库 **Settings → Pages** 中配置 GitHub Actions 自动部署。

---

## iPhone 全屏 PWA 安装与 Windows 跨端同步

1. **iPhone 添加到主屏幕**：用 **Safari** 打开已部署的 HTTPS 网址 → 点底部分享按钮 → **添加到主屏幕** → 即可全屏离线使用（断网也能刷内置 36 题与全套公式）。
2. **Windows ↔ iPhone 零成本同步**：
   - 在 GitHub → **Settings → Developer settings → Personal access tokens → Tokens (classic)** 生成一个**仅勾选 `gist` 权限**的 Token。
   - 在 Windows 端打开 Math2Lab **「同步与设置」** → 填入 Token（Gist ID 留空）→ 点击 **推送到私有 Gist**，系统会自动创建一个私有 Gist 并显示 Gist ID。
   - 在 iPhone 端打开 Math2Lab **「同步与设置」** → 填入同一个 Token 和刚才生成的 Gist ID → 点击 **从云端拉取恢复**，从此随时双向同步！
