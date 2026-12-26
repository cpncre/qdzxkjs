# 钱东中学科技社官网 · 静态镜像（qdzxkjs.top）

本仓库是 **https://qdzxkjs.top** 的完整静态镜像，用于存档与只读发布。

- **镜像时间**：2026-12-26 11:40（UTC+8）
- **源站**：`https://qdzxkjs.top/`
- **原则**：页面内容、结构、文本、样式、脚本、图片与源站**逐字节一致**；未改写文案、未增删模块、未调整链接。
- **规模**：105 个站点文件，共 217,222,535 字节（约 207 MiB）；另有本说明、清单、`.nojekyll` 与 `.gitattributes`。

源站全部页面与资源均使用相对路径（`style.css`、`images/...` 等），因此镜像保持原目录层级后，链接与相对路径关系与线上完全一致，无须改写任何 URL。

## 关于版权与授权的说明

> 以下声明沿自本仓库既有说明，继续保留。

本站点的所有内容——包括但不限于页面文案、图片、样式与脚本——其著作权及相关权利均归原作者与钱东中学科技社所有。

本仓库是在**未经原作者明确授权**的情况下建立的镜像，我们深知原作者的创作成果值得充分尊重。若原作者或任何相关权利人认为本仓库的内容不妥、希望停止收录或要求删除，恳请通过以下邮箱与我们联系：

**📧 cpncre@163.com**

我们会在收到您的来信后第一时间核实，并立即删除相应内容或下线整个仓库，同时致以诚挚的歉意。感谢您的理解与包容。

## 校验结果

| 项目 | 结果 |
| --- | --- |
| 文件数 / 总字节 | 105 / 217,222,535 |
| 本地文件与抓取清单 SHA-256 比对 | 0 项不一致 |
| 全部文件重新向源站拉取后 SHA-256、大小、Content-Type 比对 | 0 项不一致 |
| HTML / CSS / JS 中站内引用解析 | 101 处，0 处缺失 |

逐文件 SHA-256、原始 URL、字节数见 [`mirror-manifest.json`](mirror-manifest.json)。

## 目录结构

```text
.
├── index.html                 首页（关于科技社 / 社团活动 / 核心成员 / 社团成员 / 活动时间 / AI 助手）
├── news.html                  近期资讯（获奖项目、社团动态、招新计划）
├── join.html                  加入我们（招新状态、录取名单、加入流程、活动时间地点、联系方式）
├── live.html                  社团开放日图文直播回顾
├── style.css                  全站样式
├── script.js                  全站交互脚本
├── live-data.js               图文直播数据（window.QD_LIVE_DATA）
├── live.js                    图文直播渲染、灯箱与手势脚本
├── robots.txt                 源站 robots.txt（原样保留）
├── sitemap.xml                源站 sitemap.xml（原样保留）
├── images/
│   ├── school-logo.svg        Logo
│   ├── share-cover.jpg        社交分享封面
│   ├── about.jpg              关于科技社配图
│   ├── activity-1..6.jpg      社团活动配图（6 张）
│   ├── luojunlin-avatar.jpg / jiangjunrui-avatar.jpg / linzhihao-avatar.jpg
│   ├── award-medal-202612.jpg / award-ceremony-20261221.jpg
│   ├── qr-1..4.jpg            联系 / 报名二维码（4 张）
│   ├── member-group-1.jpg / member-group-8.jpg / member-group-10.jpg
│   └── live/                  开放日直播照片
│       ├── live-20261223-*.jpg        原图 37 张（5 个时段）
│       └── thumbs/live-20261223-*.jpg 列表缩略图 37 张
├── mirror-manifest.json       镜像文件清单（SHA-256 / 原始 URL / 大小）
├── .nojekyll                  供 GitHub Pages 原样发布静态文件
├── .gitattributes             关闭 Git 换行转换，保证克隆后仍逐字节一致
└── README.md
```

## 页面与依赖关系

| 页面 | 标题 | 引用的样式 / 脚本 | 页面内引用的图片 |
| --- | --- | --- | --- |
| `index.html` | 钱东中学科技社官网｜探索科技，无限可能 | `style.css?v=94`、`script.js?v=84` | `school-logo.svg`、`share-cover.jpg?v=2`、`about.jpg`、`activity-1..6.jpg`、三张 avatar、`qr-1..4.jpg` |
| `news.html` | 近期资讯｜钱东中学科技社 | `style.css?v=94`、`script.js?v=84` | `school-logo.svg`、`share-cover.jpg?v=2`、`award-medal-202612.jpg`、`award-ceremony-20261221.jpg`、`linzhihao-avatar.jpg`、`qr-1..4.jpg` |
| `join.html` | 加入我们｜钱东中学科技社 | `style.css?v=94`、`script.js?v=84` | `school-logo.svg`、`share-cover.jpg?v=2`、`linzhihao-avatar.jpg`、`qr-1..4.jpg` |
| `live.html` | 社团开放日图文直播｜钱东中学科技社 | `style.css?v=94`、`live-data.js?v=99`、`live.js?v=90` | `school-logo.svg`、`share-cover.jpg?v=2`，以及 `live-data.js` 中的 37 张直播图（列表加载 `images/live/thumbs/` 缩略图，灯箱按需加载 `images/live/` 原图） |

说明：查询串（`?v=`）是源站的缓存版本号，静态托管下会被自动忽略，文件按路径名存储（如 `style.css`、`script.js`）。

## 已保留的引用与限制记录

以下内容与源站行为一致，或因客观限制无法静态化，均按“保留原引用 + 记录限制”处理，未对页面做任何改写：

1. **外部字体（未本地化）**
   `index.html`、`news.html`、`join.html`、`live.html` 均通过 `<link>` 引用 Google Fonts：
   `https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;600;700;800;900&family=Noto+Sans+SC:wght@300;400;500;700&display=swap`（另有 `fonts.googleapis.com`、`fonts.gstatic.com` 的 `preconnect`）。
   该引用原样保留、未下载到仓库。联网时行为与源站一致；离线或 Google Fonts 不可达时，页面自动回退到系统字体，版式可能有细微差异。

2. **指向源站的绝对地址（原样保留）**
   各页面的 `canonical`、`og:url`、`og:image`、`twitter:image`、`itemprop="image"`、`image_src`、JSON-LD 结构化数据，以及 `sitemap.xml` 中的 `<loc>`，均保留 `https://qdzxkjs.top/...` 的原始绝对地址。部署到 GitHub Pages 等其他地址后，这些元数据仍指向源站，这是“不改写原文”的预期结果。

3. **未镜像的源站服务端文件**
   `robots.txt` 中 `Disallow` 的 `/live-upload.py`、`/myserver.py` 为源站服务端脚本，未被任何页面引用，无法作为静态资源镜像，也未抓取；`robots.txt` 本身原样保留。

4. **源站本身返回 404 的路径（未创建占位文件）**
   - `images/member-group-2.jpg`、`-3`、`-4`、`-5`、`-6`、`-7`、`-9`：`script.js` 中成员照片弹窗按 `images/member-group-{data-index}.jpg` 拼接路径，但源站实际只存在 `1`、`8`、`10` 三张；且脚本中 `MEMBER_PHOTO_ENABLED = false`，该弹窗在源站即已停用。三张实际存在的图片已镜像。
   - `images/live/01.jpg` 与 `images/live/thumbs/01.jpg`：仅出现在 `live-data.js` 头部注释的示例写法中，源站不存在；正文数据里的 37 张直播图及其缩略图均已完整镜像（原图 37 张 + 缩略图 37 张）。

5. **动态与交互逻辑（全部为客户端静态实现，无后端请求）**
   镜像中的 HTML / CSS / JS 全文保留，页面不含表单提交接口、AJAX、`fetch` / WebSocket 等后端调用，所有交互均在浏览器本地完成：
   - 粒子背景（Canvas，按设备性能与“减少动态效果”偏好降帧 / 暂停）、导航滚动与高亮、移动端菜单、数字滚动、滚动显现、锚点平滑滚动；
   - 二维码弹窗、成员照片弹窗（默认停用，见上条）；
   - AI 助手“林智浩”：回复内容来自 `script.js` 内置的本地问答知识库，**不是在线大模型接口**；
   - 进站提示卡片、“社团开放日”相关提示，以及“颁奖仪式已颁发”“直播已结束”等按访问时设备时间自动切换的状态文案（相关时间常量内联在脚本与 `live-data.js` 中，如直播结束时间 `2026-12-23T18:15:00+08:00`），会随访问日期不同而呈现不同状态，与源站当前行为一致；
   - 图文直播的列表渲染、缩略图懒加载、灯箱、手势缩放 / 滑动、原图下载按钮，全部由 `live.js` 读取静态 `live-data.js` 渲染。
   镜像不包含任何源站服务端能力（例如原站用于上传直播照片的脚本），仅呈现抓取时刻的静态快照；源站后续更新不会自动同步。

6. **联系方式**
   页面中的邮箱入口为 `mailto:` 链接，不经过本站表单或后端。

7. **不存在的站点图标**
   源站未提供 `/favicon.ico`、`apple-touch-icon.png`、`manifest.json`（均 404），镜像同样不添加。

## 本地预览

```bash
# 在仓库根目录执行
python -m http.server 8080
# 浏览器打开 http://localhost:8080/
```

直接双击 `index.html` 也可浏览，但建议通过 HTTP 服务预览以获得与线上一致的相对路径解析。

## 发布到 GitHub Pages

仓库为纯静态文件、无构建步骤、全站使用相对路径，可直接发布到仓库根目录或任意子路径：

1. 推送到 `https://github.com/cpncre/qdzxkjs-mirror`；
2. 仓库 **Settings → Pages**，Source 选择 `Deploy from a branch`，分支 `main`、目录 `/ (root)`；
3. 发布后访问 `https://cpncre.github.io/qdzxkjs-mirror/`。

`.nojekyll` 用于让 Pages 原样输出全部文件。

## 更新镜像

本仓库为时间点快照。需要刷新时，应重新完整抓取源站并按原相对路径覆盖同名文件，同时更新 `mirror-manifest.json` 中的抓取时间与哈希，避免新旧文件混用。
