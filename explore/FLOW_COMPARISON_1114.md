# 流程对照：11.14 版本 vs 现在的 B

对照对象：
- **11.14**：提交 `e661963`（`feat/apricot-paper-theme`），当天最后一次提交，包含解梦对话和反思卡片。
- **B**：`explore/b-afterglow` 当前版本（`7d2b8ac`）。

本文只看**交互流程和步骤**。真实 API（整理、插画、解梦对话）先不处理；凡是 11.14 调用 OpenAI 的地方，B 将来可以先用明确标注的演示内容走通同样的步骤。

---

## 一、整体结构

| | 11.14 | B |
|---|---|---|
| 主导航 | 底部三个标签：**Journal / Explore / Circle** | 首页 + 浮动底栏 **Archive / Patterns / Circle** |
| 梦的列表 | Journal 首页下方 "Past dreams" 卡片列表，可导出 | Archive 按月分组的花瓣网格；首页显示最近 5 朵 |
| 解梦、插画、统计的入口 | 集中在 **Explore** 页，先选定"当前梦"，再选做什么 | 分散在梦的详情页按钮上（Make a picture / Interpret / Share）；Patterns 在底栏 |
| "当前梦"概念 | 有。从详情页点 "Explore this dream" 会锁定这个梦，Explore 顶部显示 "Current dream · Change dream" | 没有。总是作用于正在看的那个梦 |
| 设置 | 独立页面：语言切换、Data & reset、Privacy、About | 底部面板：只有助眠声音能用，其他是 "Same as the current app" 占位 |

**结论**：11.14 的结构是"日志 / 探索 / 梦圈"三块。每个梦是一份档案，各种操作都绑在"当前梦"上，所以流程清楚。B 把操作直接放在详情页，路径更短，但缺少"做完一件事后结果去哪"的闭环（见第三、四节）。

---

## 二、记录 → 整理 → 保存

### 11.14 的步骤

1. **开始**：首页点 "Say it"（语音）或 "or write it down"（文字）→ 进入 **Catch a dream** 编辑页。
2. **编辑页**包含：
   - "Voice note · Demo" 按钮 → 进入语音页，录完点 "Use this text"，转写文字会**追加**到正文，并另存一份转写原文。
   - 正文输入框 "What do you remember?"
   - **Dream date**（日期）、**Give it a name (optional)**（标题）
   - 两个出口：**Save original**（不整理，直接保存原文）和 **✧ Tidy up with AI**（整理）
   - 说明："输入会先存在本地，再发给 AI；保存前你会先看到结果。"
3. **点整理**：
   - 先把输入**存到本地**，作为这个梦上的"未完成输入"。
   - 进入 **loading** 页："Tidying your dream…"，可以 "Cancel and keep input"。
   - 失败 → **failure** 页：显示原因，可以 Try again / Back to edit / **Keep the original instead**。
4. **Gather the fragments 确认页**：
   - **原文**（只读，"Kept unchanged"）和**整理稿**（**可编辑**）上下并排。
   - **Choose your tags**：预设标签（人物、地点等）加 AI 建议的标签。建议的标签默认**不选**，由你自己勾选。
   - 提醒："AI 可能改动细节，请对照原文再确认。"
   - 出口：**Confirm & save**（保存整理稿）或 **Keep the original instead**（只保存原文）。
5. **保存后**：跳到这个梦的详情页，提示 "Saved on this browser"。
6. **离开保护**：编辑中途返回，会问 "Leave without saving your changes?"；整理进行中离开，会问是否中止（输入已经存在本地）。
7. **恢复**：如果整理中途失败或刷新，详情页顶部会出现 "An unfinished tidy-up input is saved on this dream" 和 **Resume saved input**。

### B 现在的步骤

1. **开始**：首页点 **Speak** 或 **Write** → 进入全屏记录页。
2. **记录页**包含：
   - 光场、实时长出的花瓣和主题提示；回忆提问 "Stuck?"
   - 顶部 **Last night ⌄** 日期按钮；标题输入框
   - 语音：Listening → **I'm done** → 文字变成可编辑。文字：直接输入。
   - 出口：**Gather it** / Keep talking（或 Speak instead）/ **Discard**
3. **点 Gather it** → 整理中（模拟，约 2.4 秒），可以 Cancel。
   - 失败 → "The tidy-up didn't come back"：Try again / **Keep as written**
   - 字太少 → "A little more, please"：Back to writing
4. **Ready to keep 确认页**：
   - **Gathered / Your words** 两个标签页，**只能看，不能改**。
   - 可以改标题。
   - 主题线索（Water、Rooms 等 8 个）默认全选，点一下取消；花瓣预览跟着变。
   - 出口：只有 **Keep this dream**。
5. **保存后**：花在光里绽放，飞到详情页。
6. **离开**：点 Back 回首页，草稿留在内存里，首页出现 "Continue"。Discard 不确认，直接丢掉。

### 差异与建议（不涉及 API）

| # | 11.14 有、B 缺的 | 建议在 B 里怎么做 |
|---|---|---|
| A1 | **不整理直接保存**（Save original） | 记录页加一个次要按钮 "Keep as written"，和 Gather it 并列 |
| A2 | **整理稿可以编辑**后再确认 | 确认页的 Gathered 改为可编辑；Your words 保持只读 |
| A3 | 确认页有**第二个出口**：只保存原文 | 确认页加 "Keep my words only" |
| A4 | 标签可以**自己选和加**（人物、地点等），AI 建议默认不选 | 主题线索下面加一行 "Add a person or place"；B 现在"默认全选"，可以改成"建议默认不选"，和 11.14 一致 |
| A5 | **离开保护**和 **Discard 确认** | Back / Discard 时，如果有内容，先弹出确认面板 |
| A6 | 整理失败后**详情页可以恢复** | B 有首页的 "Continue" 草稿；失败时也要保证这一点，并在详情页说明 |
| A7 | 语音转写**单独保存**，详情页可以看 | 详情页 "Your words" 旁边加 "Transcript"（语音记录时才显示） |
| A8 | 保存后提示**存在哪里** | 绽放后的 "Kept." 下面加一行小字，比如 "Saved on this phone"（演示版要说明刷新会重置） |

> **进度**：A1–A8 已在分支 `explore/b-1114-data` 上实现（接在 11.14 的数据层上，见第八节）。离开保护用的是浏览器自带的离开提示，加上 Discard 的确认面板；Back 仍然保留草稿，首页可以 Continue。主题线索保持 B 的"默认全选"。

另外要注意数据上的一个差别：B 保存时**只存原文**，Gathered 每次打开都按规则重新算，所以"确认过的整理稿"并不存在。要做 A2/A3，需要在 B 的演示数据里多存一份确认文本。

---

## 三、梦的详情页和管理

| 功能 | 11.14 | B |
|---|---|---|
| 正文 | "Dream entry" 显示确认稿；**View original** 展开原文 | Gathered / Your words 切换 ✓ |
| 语音转写 | **View transcript** | 无 |
| 版本历史 | **Text history · N versions**，每个版本带日期 | 无 |
| 编辑 | **Edit** → 回到编辑页；原文永远保留，新正文成为新版本 | 只能改标题（刚加的） |
| 删除 | **Delete** → 确认面板："删除私人记录、插画和反思卡；已分享的帖子另外管理" | 无 |
| 导出 | **Export** → 当前梦或全部、选择版本、可附原文和解读 → Markdown | 无 |
| 插画 | 多张插画列在 "The shape of your dream"，每张标注风格和对应的正文版本 | 只有一张，显示在花的位置 |
| 解读 | 存下的反思卡片显示在详情页 | 无（没有可以保存的东西） |
| 分享 | **Share to Dream circle** → 发布流程 | 面板里三个演示按钮，点了提示 "nothing was sent" |
| 继续探索 | **✧ Explore this dream** 主按钮 | Interpret 按钮 |
| 前后翻 | 无 | 左右滑动 ✓（B 更好） |

建议：详情页底部加一排次要操作 **Edit · Export · Delete**，正文区加 **History**（版本），把已保存的画和卡片列出来。这样每个梦就成为一份完整档案。

> **进度**：已在分支 `explore/b-1114-data` 上实现，全部经过 11.14 的数据层。
> - **Edit**：新的编辑页，可以改正文、标题、日期、线索和人物地点。点 Save 才写入，新正文成为下一个版本，原文不变。没有改动时 Save 不能点；有改动时离开会先确认；写入失败时停在编辑页，改动还在。正文改过之后，详情页的标签从 "Gathered" 变成 "Edited"。
> - **History**：所有版本从新到旧排列，另列"你最初的话"。只改了标题、日期或线索的版本会注明"正文和上一版相同"；画和反思卡注明是从哪个版本做的。
> - **Export**：在浏览器里生成 Markdown 文件，不上传。可以选择是否附上原文、更早的正文（跳过没有改动正文的版本）和反思卡。插画不放进文件。
> - **Delete**：确认面板写明会一起删除几个版本、几张画、几张卡，并说明无法撤销、梦圈里的帖子另外管理。删除成功后才回到档案页。
> - 还没做：多张插画的列表（放到下一步"手动保留插画"一起做）。

---

## 四、解梦（差距最大）

### 11.14 的步骤

1. **入口**（两条路）：
   - 梦的详情页 → **✧ Explore this dream** → Explore 页，"当前梦"已锁定。
   - 底部 **Explore** 标签 → **Explore your dream**（"选一个视角，聊一聊"）→ 如果还没选梦，先进 **Choose a dream** 列表。
2. **Choose a dream guide**：
   - 顶部显示 "Current dream: 标题"。
   - 三个视角，每个都有一句说明：
     - **Freud** ◉ "Explore wishes and inner tensions"（AI conversation）
     - **Jung** ✺ "Explore symbols and personal associations"（AI conversation）
     - **Folklore** ☯ "Explore traditional cultural imagery"（Cultural reflection）
   - 免责说明："AI-inspired perspectives, not the historical people themselves"
3. **Dream room 对话页**：
   - 顶部：梦的标题、视角简介（比如 "AI guide inspired by Freud. For personal reflection, not therapy."）、隐私说明（"发送会把这个梦和对话发给 OpenAI，刷新会清空对话"）。
   - 视角**先开口提问**：
     - Freud："Which moment from this dream has stayed with you?"
     - Jung："Which image stands out, and what does it bring to mind?"
     - Folklore："Which image would you like to explore through folklore?"
   - 你输入回答 → Send → "Waiting for a reply…"，可以 **Cancel reply**。
   - 多轮来回，最多 12 轮；可以 **Start again**（会确认）。
   - 出错时显示原因，按钮变成 Retry reply。
   - 梦太长（超过 8000 字）时，让你贴一段想聊的片段。
4. **至少聊过一轮后**：出现 **Generate reflection card**。
5. **An echo of your dream 卡片页**：
   - 生成中 → "Generating your reflection card…"；失败 → Try again。
   - 卡片正面：视角符号和副标题（Psychoanalytic / Symbolic reflection / Cultural entertainment）、标题、日期，以及这几栏：
     - **Dream detail**：梦里的一个细节
     - **Personal associations**：你在对话里说出的联想
     - **One possible reading**：一种可能的解读
     - **What supports this reading**：这个解读的依据
     - **A question to keep**：留给自己的一个问题
     - **Today's fortune**：今日运势（标注"文化娱乐"）
   - 卡片下方**每一栏都可以编辑**。
   - 三个视角各有一套卡片设计。
   - 出口：**Save to this dream** / **Share to Dream circle**。
6. **保存后**：卡片出现在这个梦的详情页里，也可以附在梦圈帖子里。

### B 现在

1. 详情页 → **Interpret** → 底部面板 "Pick a voice to talk it through with"。
2. 点 Freud / Jung / Folklore → 面板里显示一句话："In the app, the X guide would read this dream and talk it through with you. Not called here, so nothing is made up."
3. 结束。没有对话、卡片和保存。

### 建议的 B 解梦流程（先不接 API）

保留 11.14 的步骤结构，用 B 的视觉语言重做：

1. **详情页 Interpret** → 全屏页面 **Choose a guide**：三个视角各有一句说明和免责语。可以用花瓣或光的颜色区分视角，而不是 ◉ ✺ ☯ 符号。
2. **Dream room**：
   - 光场缩到顶部，下面是对话。视角先开口（沿用 11.14 的三句开场问题）。
   - 演示版回复使用**固定的示例文本，并清楚标注 "Demo reply"**，不假装是 AI。将来接 API 时只换数据来源，流程不变。
   - 保留 Cancel、Start again、轮数上限的位置。
3. **Make a reflection card**：沿用 11.14 的 7 个栏目，每栏可编辑。卡片视觉可以用这个梦的花瓣作为印章，三个视角各配一种卡片底色。
4. **保存**：卡片存到这个梦里，详情页出现 "Reflections" 一节；可以分享到梦圈（目前还是演示）。

> **进度**：上面四步已在分支 `explore/b-1114-data` 上实现。视角的回复是**按规则从用户自己的话里拼出的问题**，每条标注 "demo reply"，不调用任何 AI。卡片里的 "One possible reading" 留空，由用户自己写。"Today's fortune" 是固定的演示句，标注 "for fun · demo line"。卡片按 11.14 的卡片格式（`god`、`fields`、`isDemo`）存进这个梦，刷新后还在。对话只留在当前页面，离开这个梦就清空，和 11.14 一样不保存聊天。
>
> **视角头像**：“Choose a guide” 的入口用 `explore/b/avatars.js` 里手画的 SVG 头像，采用方案 1 · 剪纸色块：Freud、Jung 是风格化的人像，民俗解梦是阴阳符号，各用视角自己的颜色。不是照片，也不是生成的图片；页面上“受这些传统启发，不代表本人”的说明保留。三套方案的对比在 `explore/b/avatars.html`，`?av=orb` 可看回原来的光点。
>
> **读法改为选填**（用户试用后觉得必填的空栏让人卡住，也不清楚卡片和下面输入框的关系）：
> - 读法不写也能保存，卡片上就不显示这一栏。
> - 输入框下面有四个起句提示（"Maybe it's about…" "It could stand for…" "It reminds me of…" "Part of me might be…"），点一下把开头填进去，只给句式，不给含义。
> - 编辑区顶部说明："This is the card above. Change anything here and it updates there."
> - **和 11.14 的差别**：11.14 的 `storage.js` 要求卡片必须有 `reading`。B 的副本 `explore/shared/1114/storage.js` 把它从必填栏移到了选填栏，卡片的 `text` 在没有读法时存为空字符串。B 的预览库不受影响；但 B 导出的备份如果含有没写读法的卡片，11.14 现有版本恢复时会拒收。如果正式版采用这个设计，11.14 的 `storage.js` 也要做同样的一行修改。

---

## 五、插画（简单对照）

| | 11.14 | B |
|---|---|---|
| 步骤 | Explore → Illustrate → 选梦 → **Build your dream**（场景描述可编辑，3 种风格）→ 生成中（可取消）→ 结果页 → **Save to this dream** / Try another / Download / Share / Share to Circle | 详情页 Make a picture → 面板（场景可编辑，选风格）→ Paint it → 在花的位置显影 → 自动成为这个梦的画 |
| 保存 | **生成后要手动保存**；可以保留多张 | 生成即保存，只有一张 |
| 失败 | 有失败页，可以重试或回去修改 | 无（演示不会失败） |

建议：显影完成后，加一步 "Keep this picture / Try another"，不要自动保存；详情页可以保留多张画。

> **进度**：已在分支 `explore/b-1114-data` 上实现。显影完成后，花的位置先显示这张画，下面出现 **Keep this picture / Try another / Let it go**；只有点 Keep 才通过 11.14 的 `addImage` 写入，同时记下风格、场景文字和对应的正文版本。Try another 只替换还没保留的那张；有没保留的画时离开页面会先提示；写入失败时这张画还留着可以再试。详情页新增 **Pictures** 一节，列出所有保留的画（从存下的文件读出来显示），点开可以看风格、场景、来自哪个版本，正文改过之后会注明"正文已改动"。三种风格现在是对同一个示例场景按规则加滤镜，看得出差别，但仍然是演示画面。单张画可以删除：画的详情里点 **Remove this picture**，确认后才删；梦本身、版本和卡片不变，发到梦圈的那份是独立副本，会保留。为此在 `shared/1114/storage.js` 里加了 `deleteImage(assetId)`（只删梦的画，和其他写入一样在同一个事务里删掉记录和文件），这是 B 探索对 11.14 数据层的唯一新增，合回正式 app 时需要一起带上。

---

## 六、梦圈发布（简单对照）

11.14：**＋ Post** → 选择关联一个梦或自由书写 → 选 **全文** 或 **只发标签** → 可附插画或卡片 → **What others will see** 预览 → Share · Demo。帖子可以评论、@ 示例用户、删除。

B：Share 面板里的 "Post to Circle · threads only" 只会提示 "nothing was posted"；梦圈页只有 3 条固定帖子。

建议：先做"预览 → 确认"这两步，让分享有一个清楚的终点。评论可以放到后面再做。

> **进度**：已在分支 `explore/b-1114-data` 上实现，帖子通过 11.14 的 `addPost` 存成**独立的公开副本**。
> - 入口：详情页 Share → **Post to Circle**，或梦圈页 **Share one of yours**（可以选任意一个梦，或自由书写）。
> - 发布页：选 **Words / Threads only**；公开文字可以改，改了不影响梦本身；主题线索可以逐个取消；人物和地点**永远不会作为线索发出去**；如果公开文字里出现了你给这个梦加过的人名或地名，会提示你再看一眼。可以附一张保留的画、一张反思卡（会提醒卡片里有梦的细节和联想）。
> - **What others will see**：和梦圈里显示的样子完全一样，写明不会带上原文、历史版本、人物地点和对话；确认 **Share · demo** 才写入，失败时什么都不发。
> - 梦圈页：你的帖子排在虚构帖子前面，可以删除（删除帖子不影响梦）；删掉梦以后帖子还在。帖子的花瓣印记由公开内容生成，不用私人原文。
> - **回复和 @**：每条帖子下面点 **Reply / N replies** 展开回复，写好点 Send 才通过 11.14 的 `comment` 存下；自己的回复可以删（`deleteComment`）。Hazel、Floyd、Diana 三条虚构帖子现在和 11.14 的示例帖子一样，第一次打开时写进预览库（带一两条虚构回复），所以也能回复。**@ Mention** 只列出 11.14 的示例用户 Floyd、Diana、Hazel、Andy，插在光标位置，写明不会通知任何人；发布页的公开文字里也能 @。
> - 早先建好的预览库里没有这三条帖子时，梦圈照常显示它们但不能回复，并提示在设置里重新开始预览。

---

## 七、建议的修改顺序

1. **解梦流程**（第四节）：差距最大，也是作品集里最有故事的部分。
2. **保存流程补齐**（A1–A5）：直接保存原文、可编辑的整理稿、只保存原文、自己加标签、离开确认。
3. **详情页档案化**：Edit / Delete / History / 已保存的画和卡片。
4. **插画手动保存**、**梦圈发布预览**。
5. 设置里的语言、数据备份：等接入真实 app 时，直接沿用 11.14 的实现。

> **进度**：第 1–5 项都已在分支 `explore/b-1114-data` 上实现。设置这一项：
> - **语言**：设置 → Language → English / 简体中文，立即生效，刷新后保留。新文案都经过 `b/i18n.js` 字典（中文词条在 `b/i18n.zh.js`，11.14 已有的同义词条沿用它的译法，例如弗洛伊德、荣格、民俗解梦、卡片各栏、存储报错）。梦的正文、标题、人物地点、卡片内容、对话和帖子标记为不翻译，按原样显示。新开的解梦对话和卡片用当时的语言生成，之后不再改动。日期跟随语言格式。
> - **备份与恢复**：用 11.14 的 `backup` / `restore` 格式。下载的文件包含这个预览里的梦（首次原文、所有版本、线索、画、卡片）和梦圈帖子。恢复前先读文件、列出里面有多少梦、帖子和文件，确认后才替换；文件不对或读取失败时什么都不替换。恢复只影响这个预览库，不碰正式 app 的数据。
> - **隐私说明**：写明所有内容只存在这个浏览器里，没有账号和同步，整理、语音、插画和解梦都是本地模拟。

---

## 八、决定：B 的界面接到 11.14 的数据层上

**把 B 的界面放到 11.14 的数据层上，而不是在 B 里重写数据层。**

### 为什么

B 现在的数据（`shared/demo.js` 的 `DS`）只存在内存里：刷新就重置，保存时只存原文，Gathered 每次打开都重新计算。11.14 的 `storage.js`（`DreamStore`）已经解决了 B 要补的大部分问题：

| 11.14 数据层已经有的 | 对应第二到四节的哪一项 |
|---|---|
| `originalText` 和 `confirmedText` 分开存，原文永远保留 | A2、A3：可编辑的整理稿，只保存原文 |
| `versions`：每次保存都生成一个新版本，带时间和来源（手动或 AI） | 详情页 History、Edit |
| `pendingDraft`：整理之前先把输入存到本地 | A6：整理失败或刷新后可以恢复 |
| `transcriptText`：语音转写单独保存 | A7：Transcript |
| 标签分类型（人物、地点、主题、事件） | A4：自己加人物、地点 |
| 插画和卡片作为附件存在梦下面，并记录是基于哪个正文版本生成的 | 插画手动保存，多张画；解梦卡片保存到梦里 |
| 写入是事务：只有真正写入成功才算保存；多个标签页同时修改时会发现冲突 | A8：保存提示可信；符合 AGENTS.md "只有写入成功才显示保存成功" |
| 删除、备份、恢复、清空 | Delete、数据备份 |

如果在 B 里重写，这些规则要重做一遍，而且两个版本会越来越不一致。接过来，B 只需要换掉"数据从哪里来、存到哪里去"。

### B 保留什么

界面、入口、输入方式、光场、花瓣和动效都不变。花瓣仍然按规则从文字和主题线索算出来，不存进数据库。

### 字段对应

| B 现在 | 11.14 数据层 |
|---|---|
| `original` | `originalText`（只在第一次保存时写入，之后不再改） |
| Gathered（现在是每次重新计算） | `confirmedText`（在确认页确认后存下来） |
| `title`、`date` | `title`、`dreamDate` |
| 主题线索（Water、Rooms…） | 类型为 `theme` 的标签 |
| 记录中的草稿 / 首页 Continue | 整理开始前：B 内存里的草稿；整理开始后：`pendingDraft` |
| 详情页的画 | `assets` 里的图片（演示图标注 `isDemo`） |
| （将来）解梦卡片、梦圈帖子 | `cards`、`posts` |

### 边界

- `storage.js` 和 `ids.js` 从 `e661963` **原样复制**，不修改，文件开头注明来源。
- **不碰正式数据库**：11.14 的正式库叫 `dreamstragm-local`。B 用一个单独的库名（`dreamstragm-b-preview`），通过 `DreamStore.create({driver})` 接入，并且运行在另一个地址（`127.0.0.1:5180`）。两层隔离，读不到、也写不到正式数据。
- 示例梦境仍是虚构内容，第一次打开时写入这个预览库。设置里提供 "Reset preview data"。
- 整理、插画、解梦仍然是演示，有明确标注，不调用付费 AI。这台电脑上目前没有 Node，11.14 的服务器也跑不起来；将来接 API 时，只需要把演示换成 `tidy.js` 等现有模块，流程不变。

---

## 九、接入真实 AI 的进度

| 功能 | 状态 |
|---|---|
| 整理 | **已接上 11.14 的整理客户端**（`shared/1114/tidy.js`，原样复制）。默认用"替身"回答：在浏览器里按规则整理、按固定词表给出人物和地点建议，不发送、不计费。地址加 `?ai=live` 才会真正请求 `/api/organize`。 |
| 解梦对话和卡片 | 还是演示 |
| 插画 | 还是演示 |
| 语音 | 两个版本都没有真实接口，按约定保持演示 |

整理这一项的做法：
- **主题（花瓣颜色）仍按规则从原话匹配**，每条主题都能找回对应的词；服务器建议的标签里只用"人物"和"地点"，作为建议显示，点了才加上，和 11.14 一样"建议标签需要由你主动选择"。服务器的"主题/事件"建议在 B 里不用。
- 发送前先把原话存下来（11.14 的 `saveForTidy` 语义）；超过 4,000 字符时不发送，直接提示分段。
- 出错时显示 11.14 原有的提示（含中文译法）。等一等能好的（超时、限流、暂不可用、结果无效）给"再试一次"；太长或被拒绝的给"回去修改"；服务器配置问题（没配置、密钥、余额、模型）只给"按原样保留"。整理中可以取消。
- `?ai=live` 时：首页、记录页和隐私说明都会写明"点整理一下会把这段记录通过本应用的服务器发给 OpenAI"。
- 测试替身：`?fail=TIMEOUT`、`RATE_LIMITED`、`MISSING_CONFIG`、`REFUSED` 等让替身按那个错误回答；`?fail=1` 失败一次后恢复。

真正接通还差：
1. ~~用 Node 服务器提供 B 的页面~~ **已完成**：`server/dev.cjs` 的文件白名单加入了 B 运行需要的 14 个文件（`explore/b/` 的页面、样式和脚本，`explore/shared/` 的演示数据和 11.14 副本），其他探索文件仍然不提供；`/explore/b` 会跳到 `/explore/b/`。测试在 `tests/explore-b.test.cjs`（这台电脑没有 Node，还没跑过）。打开方式：`pnpm start` 后访问 `http://localhost:5174/explore/b/?ai=live`。同一地址下 B 仍只用自己的预览库 `dreamstragm-b-preview` 和自己的设置键，和本应用的 `dreamstragm-local`、`dreamstragm.locale.v1` 不重名。
2. 这台电脑装 Node 24 以上，`.env` 里填 `OPENAI_API_KEY` 和 `OPENAI_MODEL`。
3. 你同意后做一次真实调用验证（会计费）。

## B 的规律页（Patterns）

- **排版：总览 + 卡片（已采用）。** 最上面三个数字格：几组梦有共同点、几个梦标了类型、最常见的标签，点一下跳到对应卡片。下面每部分是一张卡片：有共同点的梦、梦的类型、最常见的标签，右上角的数字都带单位。花瓣图例和还没归类的标签收进最下面的折叠区“花瓣代表什么”。
- **有共同点的梦：** 至少有两个相同词语的梦归为一组。花瓣图鉴里的词跨中英文对应（房间 / room），用户自己加的词只和一模一样的词对上。只比较词语，不说它们是同一个梦。
- **梦的类型：** 噩梦、重复的梦、特别清晰、清醒梦，只由用户在保存或编辑时自己选，选填。图上只统计标记过的梦，最近六个月，一个点是一个梦。
- **措辞：** 每部分的说明先讲“这是什么、可以怎么用”，不用“线索”“又一次”这类需要解释的词（全 App 的“线索 / thread”统一改叫“标签 / Tags”）；只写计数；几项并列时一起列出，不挑一个说成"最多"。
- 其他排版仍可在 `b/patterns-layouts.html` 对比：`?pl=long`（之前的长页）、`?pl=tabs`（分页）、`?pl=ask`（按问题分章）。
