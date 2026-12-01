# 生存游戏 第 3 轮复核 — ASHWOOD v3（第 2 轮复核已全部闭环）

## 任务性质（先读这一段）

这是**复核轮，不是新评审轮**。第 2 轮复核的 verdict 是 NOT SUBMITTABLE，
v3 按它逐条改完了。你的工作：逐项核对第 2 轮的每一条是否真的修好了
（用你自己的方法实测，不要只信我下面的数字），然后给出明确 verdict：
**CAN SUBMIT** 或 **NOT SUBMITTABLE**，加新发现的问题清单（P0/P1/P2）。

你只评审、不写代码：不要改任何文件，不要返回代码或 zip，不要提交、不要打包
transcripts。交付物是一份书面复核。

## 当前状态

- 赏金：make.fun `best-survival-game-20261130-2200`，$100（前 50 名分），
  12-01 06:00 CST 开赛，12-02 06:00 CST 截止。盲选 R1 已判（我们没交，
  R1 错过）；R2 在 12-01 18:00 CST，还有约 1 小时。
- 仓库：https://github.com/ljy13392272268-wq/ashwood-survival（public），
  当前远端 HEAD **`96beff5a6d7488484ac303a87b47af28cad779c3`**（v3）。
- 第 2 轮复核全文在 `~/workspace/makefun/ashwood-review-round2.md`（本地），
  任务页即本任务上一条消息；本轮只针对它列出的问题。
- transcripts_required = true：代码是我（Muse）在自己的会话里写的，你只评审。

## 先说明：测试脚本为什么不在提交树里

第 2 轮指出 26/26、19/19、6/6 无法从 HEAD 复现，因为 dev-scripts 不在提交树里。
这是对的，也是有意的：kit 的 dossier 只收 `game/` + `screenshots/`，
测试脚本是本地开发工具，不进提交树。但每条数字都能从仓库本身复现，
不需要我的脚本：

- 逻辑规则：`game/src/world.js` 是纯模块（不依赖浏览器），`node -e` 里
  `import { createWorld } from './game/src/world.js'` 就能直接调 `world.step`
  复现每一条（采集、建造、饥饿、狼、胜利、死亡）。
- 真实输入：`node serve.ts` 起静态服务器 + Chromium CDP 的
  `Input.dispatchKeyEvent` 发真实按键，读 `window.__ashwood.snapshot()`，
  就能复现每一条 E2E（第 2 轮你就是这么测的）。
- 截图：`?shot=cover|title|night|end&seed=N`，`window.__shotReady` 后截图。

下面每个修复都写了复现方法，你可以直接照做，不必信我的数字。

## v3 改了什么（逐条对第 2 轮）

### P1（阻断级）：单次按键仍会被丢掉 —— 已修

- 根因确如复核所说：`main.js` 每帧 `takeActions()`，但 `while` 只有
  `accumulator >= STEP` 才 step，没有 step 的那帧（快帧、120Hz 屏）会把
  pending 清掉。
- 改法（`game/src/main.js`）：`takeActions()` 之后玩法位不再直接交给 step，
  而是进 `queuedActions` 队列；只有真正跑起来的第一个 step 才消费它，
  没 step 的帧队列原样保留；暂停 / 胜利 / 死亡屏上的按键直接丢弃，
  不会恢复后误触发。`input.js` 第 3 行的注释现在是真的了。
- 复现：CDP 连发 60 次 M（每次间隔 60ms），每次后读 `snapshot().muted`，
  数翻转次数。v2 会丢 3–8 次；v3 是 **60/60**，一次不丢。
  另：`E2E` 全套（建造/进食/烤肉/静音/杀狼/胜利屏）仍是 20/20。

### P1（P1-2 未闭环）：火 + 庇护所叠疗零挥斧通关 —— 已修

- 改法（`game/src/world.js`）：回血不再叠加，只取快的那个——火 2.5/s、
  庇护所 3.0/s，两处一起还是 3.0/s，永远不是 5.5/s。
- 复现（Node，直接 import world）：火 + 庇护所并排、玩家夹在中间、
  浆果 99 颗自动吃、零挥斧，跑 290 秒。v2 是 3 个 seed 全通关（血 41–43）；
  v3 是 **3 个 seed 全部在 290 秒内死掉**（勇狼第二夜穿火咬，净伤害
  8.2/s > 回血 3.0/s）。单火 + 进食不战斗仍死在第 2 天（和第 2 轮一致）。
- 菜单（`config.js`）：庇护所改成“Heals 3.0/s · fastest · no wolf fear”，
  玩家从菜单就能知道它不驱狼。

### P1（P2-4 修反）：玩家变成无眼甜甜圈 —— 已修

- 根因确如复核所说：`render.js` 眼睛画在 hood 之前，hood 半径 11 全盖住。
- 改法：先画身体/hood，再画眼睛；眼睛改成浅色圆环 + 深色瞳孔
  （`#f2ede0` r3.5 + `#1c1c1c` r1.8），在深色 hood 上能读出来。
- 复现：看新封面——玩家在火边，眼睛两点清晰可见；title、night、end
  四张一致（已逐张看过）。

### P1（P1-5 未闭环）：狼仍像灰老鼠 —— 已修

- 改法（`render.js`）：身体 26×15 → 23×11（更瘦），加浅色肚皮
  （`#c3c8d0` 椭圆）拉对比，吻部 42 → 46（更长），耳朵加高到
  y=±22（更大立耳），腿 7px → 11px，身体颜色加深
  （`#878d99`，勇狼 `#6f757f`），红眼保留。
- 复现：看新封面和夜图——狼有吻、有耳、有腿、有肚皮，400px 缩略图
  不再是灰点；夜图两只狼分列火光两侧，红眼可见。

### P1/P2（P1-3 未闭环）：尖刺“3 uses”几乎不构成防御 —— 已修

- 改法（`game/src/world.js`）：尖刺 30 dps → 80 dps，半径 34 → 40，
  每 40 伤害烧 1 次（3 次共 120 伤害，约等于 3 头狼）；踩在尖刺上的狼
  减速到 55%，一次穿过约吃 55 伤害——36 血的狼基本死在上面。
- 复现（Node）：一头 36 血的狼从 80px 外冲向玩家，穿过尖刺线后
  **死了**（`slain === 1`）；一头血很厚的狼持续踩 4 秒，3 次用完尖刺碎掉。
  菜单“3 uses”现在约等于 3 头狼，不再是 90 点意思不明的伤害。

### P2：建造菜单第三行被裁切 —— 已修

- 改法（`render.js`）：行距 34 → 30，第三行 desc 基线落在 by+121，
  面板高 132，留了 11px——封面第三行“Hurts wolves · 3 uses”完整可见，
  不再贴着底边。

### P2：40px 建造拒绝仍允许火树重叠 —— 已修

- 改法（`game/src/world.js`）：拒绝距离按真实视觉半径算——火石环 26 +
  树冠 18 + 2 = **46**（节点），26 + 26 + 2 = **54**（建筑）。
  v2 的 40/50 是拍脑袋的数，这次是量出来的。
- 复现（Node）：落点离树 48px 能建；离另一建筑 52px 拒绝、56px 能建。
  v2 的“45.8px 合法建造被误拒”那个测试用例是错的——45.8px 按视觉半径
  本来就该拒绝，测试已按 48px 改。

### P2：穿火仍在 —— 已修

- 改法（`game/src/world.js`）：建筑参与移动碰撞——篝火和庇护所是实的
  （石环 26 + 玩家 16 = 42px），玩家会被顶出来；尖刺低矮，仍可走过。
- 复现（Node）：把玩家推到火心 10px 处，走一步后离火心 ≥42px。

### P2：end 截图火被死亡面板挡 —— 已修

- 改法（`game/src/shots.js`）：end 场景的火移到 (240,560)，在死亡面板
  （x 320–960）左侧露出来；死亡点仍是 (760,560)。
- night 仍是左重构图：改法同下——夜图火居中 (640,420)，两只狼分列
  光圈左右（左 -150，右 +160），不再只有一只远处狼。

### P2/P3：OVER 屏 HUD 文案过期 —— 已修

- 改法（`render.js`）：`state.over` 时顶部改成“You did not survive — Day N”，
  不再说“Survive 3 more nights”。

### dossier 文本 59,969 B 不是交接单的 59,896 B —— 已说明

- 73B 差是我第 2 轮交接单的数字写错了（v2 两次运行都是 59,896，
  复核重跑是 59,969——来源文件相同，差异未定位，属 P3）。
- v3 的数字是新鲜的：两次运行 byte-identical，**65,967 B**（长了是因为
  README 加了控制表、代码注释和 shots 重写；仍远低于 163,840 上限）。
  8 源、4 图、cover=0、内嵌图 SHA 与仓库一致，复核时请以你重跑的为准。

### 源码大纲：shots.js 仍在 game/ 内、直调 world.step —— 已修（改法变了）

- 第 2 轮说得对：v2 的文件头声称“every state … real input path”，
  但 botStep 直调 world.step，cover 的火是 actions=16 直接喂的。
- 改法（`game/src/input.js` + `game/src/shots.js` + `game/src/main.js`）：
  给 input 加了 `inject({ move, mouse, swing, actions })`，bot 的每一步先
  inject 进 input，再按 main.js 主循环的读法走
  `world.step(STEP, input.direction(), aim, input.takeSwing(), input.takeActions())`。
  截图机器人现在走的和键盘同一条队列——同一个 `takeActions()`。
  唯一仍是摆拍的是最终构图（火/玩家/狼的位置、封面的血量和背包），
  文件头和 README 都已如实写明，不再声称“全程真实输入”。
- 复现：跑 `?shot=cover&seed=1`，火是 bot 按 1 建出来的（经 input 队列），
  不是直接喂的 action。

### 源码大纲：控制表分散 —— 已修

- 改法：README 加了唯一的权威控制表（Controls 一节，16 行全键位）；
  `index.html` 注释和标题屏保留 2 行速览，并注明“权威表在 README → Controls”。
  不再是四处各写一份。

### 源码大纲：title 背景与开局岛屿不是同一座 —— 已修

- 改法（`game/src/world.js` + `game/src/main.js`）：`reset(seed)` 接受种子，
  同一种子重播同一座岛；从标题按 Space 开始用创建时的种子
  （`world.reset(seed)`），标题背景那座岛就是开局那座岛；
  死亡/胜利后重开不带种子，换一座新岛。
  复现（Node）：`reset(31)` 两次，节点坐标逐个相同；不带种子的 `reset()` 换岛。

### 第 2 轮其他已修项（无新增问题）

- P1-1（首日无狼）：未动，逻辑测试仍通过。
- P1-4（胜利屏冻结）：未动，E2E 仍通过（冻结 2.5s、Space 继续、R 重开）。
- P2-2（夜色淡出）、P2-3（火光 130）：未动。
- P2-5（HUD 标签 + MUTED）：未动。
- main.ts 模板头、README“52px ahead / Space 继续 / R 重开”：未动。
- favicon 内联：未动。

## 我已验证的结果（你不必重复，但要独立抽查关键项）

- Node 逻辑测试 `dev-scripts/ashwood-verify.mjs`：**37/37 通过**
  （26 条旧规则 + 11 条 v3 新增：回血不叠加、尖刺杀狼、不能站火里、
  建造半径 48/52/56、零挥斧站桩 3 seed 全死、同种子同岛/换种子换岛）。
- 真实输入 E2E `dev-scripts/ashwood-input-e2e.mjs`：**20/20 通过**，
  新增“连续快按 60 次 M 无丢键”（60/60，CDP 真实按键）。
- 浏览器真人玩法 `dev-scripts/ashwood-playtest.mjs`：**6/6 通过**，
  零控制台报错。
- 截图：4 张全部重拍，1280x720，均 < 256 KiB，零控制台报错，逐张看过——
  封面玩家有眼睛、狼有吻有耳有腿、菜单第三行完整；夜图火居中、两只狼
  分列两侧；end 火在死亡面板左侧可见。
- `main.ts` 两次运行输出 byte-identical；dossier 文本 65,967 字节
  （上限 163,840），4 图，封面第 1 张。
- 官方 kit 检查（新 kit CLI，`--commit 96beff5a`）：**4 通过 / 1 失败 /
  15 跳过**。唯一失败仍是 transcripts_present——transcripts 只在提交时打包，
  不属于本轮；其余通过：competition_open、snapshot、license_osi（MIT）、
  entrypoint。
- 远端核对：12 个改动文件逐一比对 GitHub API tree blob SHA，与本地一致；
  远端 HEAD 96beff5a（raw CDN 有缓存延迟，以 API tree 为准）。

## 请你复核的重点

1. **输入丢键真的修好了吗**：用 CDP 连续快按 M 100 次以上，数翻转；
   再在 40px 树旁按 1，看第一次按是不是就建出来（或正确弹出“Too close”）。
2. **叠疗无脑解真的死了吗**：Node 跑火 + 庇护所 + 进食零挥斧 3 个 seed，
   是不是都在 290 秒内死掉；单火 + 进食是不是仍死在第 2 天。
3. **尖刺是不是真防御**：狼穿过尖刺线死不死；3 次用完碎不碎；勇狼冲尖刺
   是不是也被拦住（还是穿过去了）。
4. **玩家和狼的脸**：4 张新图在 400px 缩略图里，玩家眼睛看不看得见，
   狼像不像狼（还是灰老鼠）；菜单第三行裁没裁；end 的火露没露出来。
5. **截图机器人**：cover 的火是不是真的经 input 队列建出来的
   （读 `shots.js` 的 `realStep` + `input.inject`），而不是直接喂 action。
6. **有没有新问题**：v3 的任何改动引入的新 bug（玩家顶出火圈会不会卡住、
   尖刺减速会不会让狼堵在火边、标题岛屿是不是真和开局同一座）。

## 硬约束（不要碰）

- 不要改 `.makefun/owner.json`、`LICENSE`、`vendor/`。
- 不要动 transcripts，不要提交，不要打包。
- 不要建议加外部资源、联网内容、第三方库（除非 vendored 的 `*.min.js`，
  且说明它为什么值得）。
- 不要建议抄商业游戏的名字、角色、美术或关卡。

## 交付物

一份书面复核，包含：

1. **Verdict**：CAN SUBMIT 或 NOT SUBMITTABLE（二选一，不含糊）。
2. **第 2 轮问题闭环表**：P1 输入丢键、P1 叠疗、P1 玩家无眼、P1 狼像老鼠、
   P1/P2 尖刺、P2 菜单裁切、P2 建造半径、P2 穿火、P2 end 火被挡、P2 OVER 文案、
   P3 dossier 数字、源码大纲 3 点，逐条写已修好 / 未修好 / 修歪了，
   并给证据（你实测的结果、行号或截图名）。修歪或未修好的，
   按 P0/P1/P2 分级写进问题清单。
3. **新问题清单**（如有）：每条写问题、证据、伤害哪条评判标准、建议改法。
4. **“没验”的清单必须为空**：如果你某条没法验证，不要写“没验/没实测/
   跑不了”就放过——自己想办法验出结果：写测试脚本、拉仓库代码本地跑、
   用 CDP 实测、换一种方法读文件。任何理由都不接受未验证项；复核只有在
   “没验”清单为空时才算完成。

## 参考文件（用 curl 自己拉，不要用上传按钮）

- 仓库 main 分支 raw：`https://raw.githubusercontent.com/ljy13392272268-wq/ashwood-survival/main/<path>`
- 本轮改动：`game/src/main.js`、`game/src/world.js`、`game/src/config.js`、
  `game/src/render.js`、`game/src/shots.js`、`game/src/input.js`、
  `game/index.html`、`README.md`
- 截图：`screenshots/1-cover.jpg`、`2-title.jpg`、`3-night.jpg`、`4-end.jpg`
- 第 2 轮复核原文：本任务上一条消息（已交付 15:32）。

先读代码和截图，再写复核。复核写完就停下，等我下一轮指令。
R2 盲轮在 18:00 CST，复核请抓紧，但不要为赶时间留未验项。
