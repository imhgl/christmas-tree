# 冬夜星愿 · 极光圣诞树

一份可以在浏览器里打开的 3D 圣诞礼物。轻点拆开礼盒，星光盘旋升起点亮圣诞树，极光、雪丘、流星与八音盒旋律同时登场。

**在线体验：[tree.imhgl.com](https://tree.imhgl.com/)**

> 建议使用开启了硬件加速的现代桌面或移动浏览器。页面需要联网加载字体；音乐和场景音效会在首次交互后开始播放。

## 体验

- 点击 **「轻点拆开圣诞礼盒」**，或直接点击礼盒，观看开箱、星光汇聚与圣诞树成形的动画。然后点击右下角的音乐按钮可以切换配乐。
- 在舞台上拖动，旋转圣诞树；在树成形后轻点画面，可以在落点放出烟花。
- 右下角的按钮可以手动放烟花、重新观看礼盒动画，以及开启或关闭八音盒旋律。
- 画面会随设备尺寸自适应，并处理了 WebGL 上下文丢失后的恢复提示。

## 本地运行

需要 [Bun](https://bun.sh/)；项目以仓库内的 `bun.lock` 锁定依赖版本。

```sh
bun install --frozen-lockfile
bun run dev
```

打开终端提示的地址即可预览。可用的脚本：

| 命令 | 作用 |
| --- | --- |
| `bun run dev` | 启动本地开发服务器 |
| `bun run build` | 构建生产站点到 `dist/` |
| `bun run preview` | 本地预览生产构建 |
| `bun run lint` | 使用 TypeScript 做静态类型检查 |

## 技术栈

React 19、TypeScript、Vite 8、Three.js、Tailwind CSS 4。极光、雪丘、流星与烟花由 2D Canvas 绘制，礼盒与粒子圣诞树使用 Three.js，八音盒音效由 Web Audio API 合成。应用没有后端服务，也不需要配置 API Key。

## 部署

推送到 `main` 分支会触发 [GitHub Pages 工作流](.github/workflows/deploy-pages.yml)：使用 Bun 安装锁定的依赖，执行类型检查和构建，然后发布 `dist/`。地址为 [tree.imhgl.com](https://tree.imhgl.com/)，域名配置写在 [`public/CNAME`](public/CNAME) 中。

DNS 由阿里云托管，`tree` 主机记录的配置如下：

| 类型 | 主机记录 | 记录值 |
| --- | --- | --- |
| CNAME | `tree` | `imhgl.github.io` |

域名绑定在仓库的 **Settings → Pages** 中管理，HTTPS 由 GitHub Pages 自动签发证书。

## 目录

```text
.
├─ .github/workflows/deploy-pages.yml  # 自动构建并发布 Pages
├─ public/CNAME                        # 自定义域名
├─ src/
│  ├─ App.tsx                          # 页面布局与交互控件
│  ├─ scene/
│  │  ├─ ChristmasScene.ts             # Three.js 舞台、动画与指针交互
│  │  ├─ christmasTree.ts              # 粒子圣诞树
│  │  ├─ giftBox.ts                    # 礼盒
│  │  ├─ effects.ts                    # 星光与天空效果
│  │  ├─ Backdrop2D.tsx                # 极光、雪丘、流星与烟花
│  │  ├─ audio.ts                      # 八音盒音效
│  │  └─ textures.ts                   # 程序化贴图
│  └─ assets/images/                   # 背景图片
├─ index.html
└─ package.json
```

愿你的冬夜有暖，星光常伴。
