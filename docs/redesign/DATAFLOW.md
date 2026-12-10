# 数据流

四张图，从远到近：构建时数据怎么变成页面，页面里的数据长什么样，浏览器里状态怎么流，弹层和网址怎么联动。每张图下面写清「谁写、谁读」，因为联动出错几乎都是两处在写同一份状态。

## 1. 构建：从上游仓库到 Cloudflare

```mermaid
flowchart TD
  U["data/upstream/<br>上游仓库快照<br>evidence.json, locales/*.json"] --> M["src/model.ts<br>解析和校验<br>坏数据直接报错"]
  E["content/explain/*.json<br>本站的白话改写"] --> M
  F["content/upstream-fingerprints.json"] --> M
  M --> S["Upstream<br>Study[64] + Guide × 8 语言"]
  S --> P["src/pages.ts sitePages()<br>Page[] 路由表"]
  UI["src/ui/*.json<br>界面文案 × 8"] --> R
  P --> R["renderPage() × 8 语言<br>每页一个 HTML 字符串"]
  R --> D["dist/<br>633 个收录页 + 8 个不收录页 + 9 个 404"]
  A["src/assets/site.js, site.css<br>vendor/xxd/"] --> D
  D --> C{"scripts/check.ts<br>链接、h1、hreflang、<br>结构化数据、体积上限"}
  C -- 通过 --> W["wrangler deploy<br>Workers 静态资源"]
  C -- 失败 --> X["停止，不部署"]
```

谁写、谁读：
- 上游数据只在 `model.ts` 里被解析一次。之后所有代码拿到的都是 `Study` 类型，不再检查字段在不在。
- 页面只由 `pages.ts` 生成。改版不加新的生成步骤，也不加给浏览器用的 JSON 文件；浏览器要的数据都在 HTML 里（卡片的 `data-*` 属性）或研究页本身里（概览段）。
- `check.ts` 只读 `dist/`，不读源码。它检查的是读者实际拿到的东西。

## 2. 页面里的数据

改版加三个类型。它们是这次改版的骨架，别的代码都围着它们写。

```ts
// 墙上的一张卡片。种类由数据决定，不由页面决定。
type Tile =
  | { kind: 'study'; study: Study }   // 问答卡
  | { kind: 'myth'; study: Study }    // 误区卡：isMyth(study) 为真才可能出现
  | { kind: 'guess'; study: Study };  // 猜一猜卡：isQuizzable(study) 为真才可能出现

// 一面墙由哪个页面产生，决定卡片集合、默认排序和哪些筛选可用。
type WallPreset =
  | { kind: 'home' }                    // 全部，精选顺序，三种卡混排
  | { kind: 'studies' }                 // 全部，按领域排序，只有研究卡
  | { kind: 'topic'; topic: TopicId }   // 一个领域，领域筛选锁定
  | { kind: 'myths' }                   // 只有误区卡
  | { kind: 'saved' };                  // 收藏的 id，浏览器里决定显示哪些

// 浏览器里墙的筛选状态。和网址一一对应。
type WallState = {
  topic: TopicId | null;
  direction: Direction | null;
  grade: Grade | null;
  q: string;
};
```

`Tile` 的种类用 P2 选定的卡片设计来定。如果选的是问答卡或图表卡，`myth` 和 `guess` 两种就删掉，不留着备用。

卡片输出到 HTML 时带上筛选用的属性，浏览器不用再查别的数据：

```html
<li data-id="coffee" data-topic="drinking" data-direction="helps" data-grade="B"
    data-search="喝咖啡 好不好 ……">
  <a class="tile" href="/zh/studies/coffee/">……</a>
</li>
```

## 3. 浏览器：墙

```mermaid
flowchart TD
  H["HTML 到达<br>64 张卡片全部在里面"] --> P0["没有 JS：<br>普通网格，全部可见可点"]
  H --> J["site.js 启动"]
  J --> Q["读网址 ?topic&dir&grade&q<br>→ WallState"]
  Q --> A["apply(state)<br>给不符合的卡片加 hidden"]
  A --> K["pack()<br>量可见卡片高度，设跨行数"]
  K --> V["读者看到的墙"]
  I["读者改筛选"] --> S["新 WallState"]
  S --> RS["history.replaceState(网址)"]
  S --> A
  RO["ResizeObserver<br>列宽变了 / 字体加载完"] --> K
```

谁写、谁读：
- `WallState` 只有筛选条的事件处理一个地方写。网址只是它的影子：启动时读一次，之后只写不读。
- `pack()` 只读卡片高度、只写跨行数，不移动 DOM 节点。所以 Tab 键顺序、读屏顺序和 DOM 顺序永远一致。
- 收藏（`localStorage` 的 `healthy-saved`）只有收藏按钮和清单页写，墙只读它来决定清单墙显示哪些卡。

为什么不像对方那样把卡片搬进几个列容器：搬了以后 DOM 顺序变成「第一列从上到下、第二列从上到下」，键盘用户会跳来跳去，筛选时还要重建所有列（对方实测就是一帧跳变）。用 CSS 网格的跨行数，只改样式不改结构。

为什么不用浏览器自带的瀑布流：本机 Chrome 159 不支持 `display: grid-lanes`，也不支持 `grid-template-rows: masonry`（实测 `CSS.supports` 返回 false）。以后支持了，可以用 `@supports` 换掉 `pack()`。

## 4. 浏览器：概览弹层

### 状态图

```mermaid
stateDiagram-v2
  [*] --> 关闭
  关闭 --> 加载中: 点卡片 / Enter<br>pushState(研究页网址)
  加载中 --> 打开: 取到研究页并找到 data-peek 段
  加载中 --> 失败: 网络错误 / 没找到该段
  失败 --> [*]: 直接跳转到研究页
  打开 --> 加载中: 上一个 / 下一个<br>replaceState(新网址)
  打开 --> 关闭: Esc / 遮罩 / 关闭按钮<br>history.back()
  打开 --> 关闭: 返回键（popstate）
  加载中 --> 关闭: 返回键（popstate）
  打开 --> [*]: 「读全文」<br>正常跳转到研究页
```

```ts
type PeekState =
  | { kind: 'closed' }
  | { kind: 'loading'; id: string; from: HTMLElement }  // from：关闭后把焦点还给它
  | { kind: 'open'; id: string; from: HTMLElement };
```

失败不是一个停留的状态：取不到就直接跳到研究页，读者得到的结果和没有 JS 时一样。

已经取过的研究页留在内存里（最多 64 个，每个约 6.5 KB 压缩后），上下一个和再次打开都不再请求。

### 网址和历史记录

| 动作 | 弹层 | 网址 | 历史记录 | 墙的滚动位置 | 焦点 |
| --- | --- | --- | --- | --- | --- |
| 在墙上，已滚动到 1800 | 关闭 | `/zh/?topic=sleep` | n | 1800 | 页面 |
| 点「咖啡」卡片 | 打开 | `/zh/studies/coffee/` | n + 1（push） | 1800，弹层内滚动不影响墙 | 弹层标题 |
| 下一个 | 打开，换内容 | `/zh/studies/tea/` | n + 1（replace） | 1800 | 弹层标题 |
| Esc / 遮罩 / 关闭按钮 | 关闭 | `/zh/?topic=sleep` | 回到 n（back） | 1800 | 「茶」那张卡片 |
| 返回键 | 关闭 | `/zh/?topic=sleep` | 回到 n | 1800 | 「茶」那张卡片 |
| 关闭后按前进键 | 重新打开「茶」 | `/zh/studies/tea/` | n + 1 | 1800 | 弹层标题 |
| 弹层开着时刷新 | 完整研究页 | `/zh/studies/tea/` | 不变 | 0 | 页面 |
| 按住 Cmd 点卡片 | 不打开 | 不变 | 不变 | 不变 | 不变，新标签页打开研究页 |
| 没有 JS 点卡片 | 无 | `/zh/studies/coffee/` | n + 1 | 0 | 页面 |
| 弹层里点「读全文」 | 关闭 | `/zh/studies/tea/` | 原地重新载入同一网址 | 0 | 页面 |

这张表就是 P5 的验收清单，`peek.json` 场景每一行都要走一遍。

关闭时用 `history.back()` 而不是 `replaceState` 回墙的网址：这样历史记录里不会留下一条研究页的记录，读者之后按返回键不会「回到」一个已经关掉的弹层。

## 5. 浏览器里的存储

| 键 | 谁写 | 谁读 | 内容 |
| --- | --- | --- | --- |
| `healthy-saved` | 收藏按钮、清单页的「移除」「保留分享的清单」 | 顶栏数量、收藏按钮状态、清单墙 | id 数组，最新在前 |
| `healthy-rail` | 侧栏左下角按钮、`[` 键 | head 内联脚本（首次绘制前）、`site.js` 的侧栏状态机、其他标签页的 `storage` 事件 | 只有 `collapsed`；没有这个键 = 展开 |
| `healthy-lang` | 语言菜单里的点击 | 根地址的跳转脚本 | 语言代码 |
| `healthy-guesses` | 墙上的猜一猜卡、猜一猜页 | head 脚本（首次绘制前把已猜的卡摆好）、猜一猜页（先出没猜过的、成绩） | `{ 研究 id: 选的方向 }` |
| `healthy-seen` | 研究页打开、速览打开 | head 脚本（标记、看过 N 项）、「只看没看过的」 | id 数组，最新在前 |
| UI Kit 外观 | 外观按钮 | UI Kit 的 `boot.js` | 明暗、主色、圆角 |

改版不加新的存储键。筛选状态在网址里，不存到本地。
