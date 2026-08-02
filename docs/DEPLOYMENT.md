# AutoLens 部署方案：Cloudflare Workers (OpenNext)

> 结论：用 **@opennextjs/cloudflare**（OpenNext 适配器，1.0 GA 于 2026-02，官方支持 Next.js 16 全系）部署到 Cloudflare Workers 边缘网络。页面/API 全球边缘运行，视频走 Cloudflare Stream CDN，数据库用 Neon（us-east-2）。整套零自建服务器，成本 $0-5/月起步。

---

## 一、为什么是 Cloudflare Workers 而非其他

| 方案 | 成本 | 延迟(美国用户) | 维护 | 结论 |
|------|------|--------------|------|------|
| **Cloudflare Workers + OpenNext** | $0-5/月 | 边缘节点 <50ms | 自动 | ✅ 首选 |
| 腾讯云新加坡 | 已有(约$10-30/月) | ~200ms | 手动(PM2/Nginx/证书) | 备选/回源 |
| Vercel | $0-20/月 | 边缘 <50ms | 自动 | 备选（但绕开Cloudflare生态） |
| App Store / Google Play | $25-99/年 | - | 审核+壳开发 | ❌ 现在不上 |

**关键点：** 视频已走 Cloudflare Stream CDN，数据库在 Neon（美国），页面放 Workers 边缘 = 全链路都在离美国用户最近的位置。服务器？不存在，无需运维。

**成本真相（正反论证）：**
- 正：Workers 免费计划 100k 请求/天，冷启动期完全够；OpenNext worker bundle 通常 <1MB（免费限额3MB内）
- 反：如果你的 bundle 超限（依赖大），需要 Workers Paid $5/月；大文件上传/长任务不适合 Workers（本方案上传走 Stream 直传，规避了）

---

## 二、架构图

```
用户(美国) → Cloudflare 边缘
                │
        ┌───────┴────────┐
        │ Workers (OpenNext)│ ← 页面 + API 路由
        │ .open-next/worker │
        └───────┬────────┘
                │ env vars
   ┌────────────┼────────────────┐
   │            │                │
Neon Postgres  Cloudflare Stream  Auth JWT
(us-east-2)     (视频CDN+转码)    (AUTH_SECRET)
   │            │
   └── 视频 URL 直出给前端播放器（hls.js）
```

数据流：浏览器 → Workers API → Neon 查 feed → 返回视频元数据(含 Stream HLS URL) → 前端 hls.js 播放（直连 Stream CDN，不经过 Worker）。

---

## 三、前置条件（凭证清单）

| 凭证 | 来源 | 已有？ |
|------|------|--------|
| Cloudflare Account ID | 你的 Stream 页面 URL | ✅ 1e3ed646a034416a14b6a351129c5547 |
| Cloudflare API Token（Workers编辑权限） | Dashboard → My Profile → API Tokens | 需要新建 |
| Neon DATABASE_URL | 你已提供 | ✅ |
| AUTH_SECRET | 生产随机生成 | ✅ 已设(dev值，上线换) |
| 域名（可选） | 注册 autolens.app | 需要购买(~$12/年) |

---

## 四、部署步骤（WSL 环境）

```bash
# 1. 安装依赖（项目目录 ~/autolens）
cd ~/autolens
npm install -D @opennextjs/cloudflare wrangler

# 2. 初始化 OpenNext（生成 wrangler.jsonc + 适配配置）
npx @opennextjs/cloudflare@latest init

# 3. 本地预览（验证适配器构建没问题）
npm run preview   # 或 npx @opennextjs/cloudflare preview

# 4. 配置环境变量 → wrangler.jsonc 的 vars（或用 dashboard Secrets）
#    生产环境敏感值（DATABASE_URL/AUTH_SECRET/STREAM_TOKEN）建议用：
npx wrangler secret put DATABASE_URL
npx wrangler secret put AUTH_SECRET
npx wrangler secret put CLOUDFLARE_ACCOUNT_ID
npx wrangler secret put CLOUDFLARE_STREAM_TOKEN
#    （secret 不进代码、不进 dashboard vars，最安全）

# 5. 构建 + 部署
npx @opennextjs/cloudflare build
npx wrangler deploy

# 6. 部署后绑定域名（在 dashboard 或）
npx wrangler domains add autolens.app
```

**说明：** init 会根据你的 Next.js 16.2 自动生成正确配置（官方 Deployment Adapters API）。若 init 后构建报错，以 `npx @opennextjs/cloudflare build` 的输出为准排查。

---

## 五、环境变量（生产）

| 变量 | 值 | 存放位置 |
|------|-----|---------|
| DATABASE_URL | 你现有的（Neon pooler 串） | wrangler secret |
| AUTH_SECRET | 生成随机长串：`openssl rand -base64 32` | wrangler secret |
| CLOUDFLARE_ACCOUNT_ID | 1e3ed646a034416a14b6a351129c5547 | wrangler secret |
| CLOUDFLARE_STREAM_TOKEN | 现有 token | wrangler secret |

⚠️ 注意：`channel_binding=require` 参数在 Worker 环境可能不被 neon 驱动支持，若连不上库，去掉该参数重试（Neon 连接串末尾参数可裁剪）。

---

## 六、PWA 配置（上线前必做，30分钟）

当前项目还没有 PWA，需要补两块：

### 6.1 应用清单 `src/app/manifest.ts`（Next 原生支持）

```ts
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AutoLens — Car Videos & Parts",
    short_name: "AutoLens",
    description: "Car videos, DIY fixes, and the right parts for your vehicle.",
    start_url: "/",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
```

### 6.2 Service Worker `public/sw.js`（简单缓存壳）

```js
// 简单离线壳：预缓存首页，运行时缓存静态资源
const CACHE = "autolens-v1";
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/"])));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(
    caches.match(e.request).then(
      (hit) =>
        hit ||
        fetch(e.request).then((res) => {
          const copy = res.clone();
          if (res.ok && e.request.url.includes("/_next/static/")) {
            caches.open(CACHE).then((c) => c.put(e.request, copy));
          }
          return res;
        })
    )
  );
});
```

### 6.3 注册（`src/app/layout.tsx` 加一行）

```tsx
{/* 注册 service worker */}
<script
  dangerouslySetInnerHTML={{
    __html: `if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{});`,
  }}
/>
```

### 6.4 图标

用 ffmpeg 或在线工具生成 192/512 的黑色圆角图标（放 public/）。

**PWA 效果：** 手机浏览器"添加到主屏幕" = 全屏无地址栏的 App 体验。这是现阶段替代原生 App 的关键一步。

---

## 七、域名

- 推荐注册 `autolens.app` 或 `carlens.app`（.app 域名强制 HTTPS，天然加分）
- 注册商：Namecheap / Cloudflare Registrar（Cloudflare 注册最顺，Dashboard 直接绑定 Workers）
- 绑定后：`npx wrangler domains add autolens.app`

---

## 八、上线验证清单

- [ ] `https://<你的域名>` 首页加载，feed 正常滑动播放
- [ ] 注册/登录/登出全流程可用（AUTH_SECRET 已换生产值）
- [ ] 点赞/评论/关注写入 Neon（dashboard 可见）
- [ ] 视频播放走 Cloudflare Stream（network 面板看 customer-*.cloudflarestream.com）
- [ ] 手机浏览器"添加到主屏幕"出现 App 图标，打开全屏
- [ ] 行为埋点有数据（interactions 表 count 增长）
- [ ] 首页 Lighthouse 性能分 >80（视频页特殊，首屏优先）

---

## 九、成本表（冷启动期）

| 项 | 月成本 |
|----|--------|
| Cloudflare Workers | $0（免费100k请求/天；超限才$5） |
| Cloudflare Stream | 按量：存储$5/千分钟 + 交付$1/千分钟（小流量 $1-5） |
| Neon | $0（免费额度） |
| 域名 | ~$1/月（年付$12） |
| **合计** | **约 $1-10/月** |

---

## 十、坑与对策

| 坑 | 对策 |
|----|------|
| Worker bundle 超 3MB 免费限额 | 依赖瘦身；不行就 Workers Paid $5/月 |
| neon 驱动在 Worker 不兼容 channel_binding 参数 | 连接串去掉 `&channel_binding=require` |
| cookie 的 secure 属性 | 生产环境自动为 true（NODE_ENV=production），必须 HTTPS 访问（.app 域名天然 HTTPS） |
| WSL 下 wrangler 登录 | `npx wrangler login` 浏览器授权，token 存 ~/.wrangler |
| 上传大视频走 Worker | ❌ 不要！上传走 Stream 直传 API（tus），Worker 只处理元数据 |

---

## 十一、备选方案（如果 OpenNext 部署受阻）

腾讯云新加坡（你已有服务器）：

```bash
# 生产构建 + PM2 + Nginx（传统 Node 部署，最稳）
cd ~/autolens && npm run build
scp -r ~/autolens <腾讯云>:~/autolens
# 服务器上：npm ci --omit=dev && pm2 start npm --name autolens -- start
# Nginx 反代 3000 端口 + certbot 证书
```

优点：兼容性100%；缺点：延迟高（新加坡→美国 ~200ms）、要维护。作为 OpenNext 失败时的保底，不做首选。

---

## 十二、部署后自动发布（CI，可选）

GitHub Actions 推送即部署：

```yaml
# .github/workflows/deploy.yml
name: Deploy
on: { push: { branches: [main] } }
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: npm ci
      - run: npx @opennextjs/cloudflare build
      - run: npx wrangler deploy
        env:
          CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
```

（CI 环境变量用 GitHub Secrets 管理，代码里零凭证。）
