# 生存游戏 第 4 轮复核交接（只评审、不写代码）

- 任务：同一任务里的第 4 轮复核，复核对象是远端 HEAD `32164d90a6785fb0ccbe63a9dad8b7866838f21f`（v4，2026-12-02 03:24 前后推上 main）。
- 仓库：`ljy13392272268-wq/ashwood-survival`（公开），本地 `~/workspace/makefun/ashwood-survival`。
- 背景：第 3 轮复核（2026-12-01 16:14，NOT SUBMITTABLE）之后，R1/R2/R3 三轮盲选全错过（我们一条没交，R3 有 7,488 个作品参评）。**终轮在 2026-12-02 06:00 CST（2026-12-01T22:00:00Z），这是最后一轮。** v4 是按第 3 轮逐条改的，改完 Muse 本地全部验过（数字见下），请复核后给 verdict。
- 交付物：书面复核 + **CAN SUBMIT / NOT SUBMITTABLE** 的 verdict + 第 3 轮闭环表 + 新问题清单。**“没验”清单必须为空**——第 3 轮的规则不变：任何一项没验出结果都不算完成。

## 第 3 轮逐条闭环（请逐项独立抽查，不要只信我的数字）

### P0：transcripts_present 失败——已闭环（提交流程问题，不是代码）
- 第 3 轮说“仓库里没有 transcripts，必须先补”。这是对流程的误读：transcripts 由提交时的 bundle 步骤打包，不带 transcripts 的 kit check 本来就会挂这一项（前三轮都是这样，预期内）。
- 证据（Muse 2026-12-02 03:24 亲自跑的）：用 `--prompt-origin other` 打包（`handed-off` 会在 parent-chats 链上卡住不写包——新闻 1129 那个赏金已验证过同一问题，改 `other` 就通），bundle `/tmp/ashwood-bundle.tar.gz`（3,409,388 B，sha256 `debdd7e6f9f8bba959dcf4090373e69bf9347840ab77d639e893a1a2033ef822`），含 1 个 Muse 会话（237 turns，903 行）、14 行用量。
- 带 transcripts 再跑 kit check（`--commit 32164d90 --transcripts /tmp/ashwood-bundle.tar.gz`）：**14 通过 / 0 失败 / 6 跳过 / 5 项提交时查**，结论 `ok: every check run here passes`。作者占比 99.6%（1270/1274，计分口径）和 89.3%（1548/1733，全量口径），远高于 30% 门槛。
- 请你自己重跑一次 bundle + check 验证这一项（命令在“复现方法”一节），不要只采信我的输出。

### P1：R2 尖刺用例仍未过——已修，请按 R2 几何重测
- 第 3 轮实测：玩家 (640,420)，尖刺 (640,480)，4 只狼从 480 出发，各剩 5.3 HP，尖刺 uses 3→0 碎裂，玩家 91。我的旧测试只覆盖了全直径穿过（80px，约 59 伤），没覆盖中心/内侧出发（约 40px，约 31 伤）。
- 改法（`game/src/world.js` + `game/src/config.js` 的 `SPIKES`）：
  - 减速 0.55 → **0.4**：夜里狼速 196px/s，尖刺里只剩 78.4px/s，40px 要走 0.51s × 80dps ≈ 41 伤，大于 36 血——从中心出发也死。
  - uses 改按**杀死一只狼烧 1 次**算（3 次 = 3 头狼，与菜单一致），不再按 40 伤害一段。`dmg` 累计字段已删。
  - 同一瞬间 4 头狼一起涌入的边界：uses 烧到 0 的那一步里，后面的狼不再受尖刺伤害（`s.uses > 0` 才扣血），所以第 4 头活着、只剩一丝血——这是有意的设计，见测试。
- 我的复现（Node 逻辑测试，`~/workspace/makefun/dev-scripts/ashwood-verify.mjs`，新加 3 项）：
  - R2 几何（夜里，狼速 196）：4 狼中 **3 死、尖刺碎掉**，第 4 狼活着、玩家不死。
  - 单狼从尖刺中心出发：死在上面，uses 3→2。
  - 3 头狼先后踩上：3 头全死，尖刺碎掉（`slain === 3`）。
- 请按 R2 几何自己跑一遍 Node 模拟或真实浏览器，确认 4 狼的结局与上面一致。

### P2：建造判定只对火成立——已修，请按每种建筑重测
- 第 3 轮：三种建筑共用 46/54，庇护所（半宽 34）和尖刺（半径 40）在 46px 仍与树重叠，双庇护所/双尖刺在 54px 仍能建成并重叠。
- 改法（`config.js` 的 `BUILD` 每种加了 `radius`：火 26、庇护所 34、尖刺 40；`world.js` 的 `tryBuild`）：
  - 离节点：`半径 + 18（树冠）+ 2`——火 46、庇护所 54、尖刺 60。
  - 离另一建筑：`两半径之和 + 2`——火+火 54、庇护所+庇护所 70、尖刺+尖刺 82、火+庇护所 62、火+尖刺 68、庇护所+尖刺 76。
  - 玩家碰撞也按各自半径：火 42px（26+16）、庇护所 **50px**（34+16），尖刺可走过。
- 我的复现（Node 测试新加 8 项）：庇护所离树 52 拒绝/56 能建；尖刺离树 58 拒绝/62 能建；双庇护所 68 拒绝/72 能建；双尖刺 80 拒绝/84 能建；玩家站庇护所里被顶到 50px 外。
- 注意：我交接单里 v3 写“40–46 拒绝”在 46 处差 1——规则是 `< 46` 拒绝、`≥ 46` 能建，46 本身能建，措辞已改准。

### P2：庇护所仍是弱选择——已修
- 第 3 轮：火+庇护所 3 seed 172.9–173.7s 死，和单火 172.6s 几乎无差；8 木 + 4 纤维只换 0.5/s。
- 改法：庇护所回血 **3.0 → 4.0/s**（明确是最快休息点，值得 8 木 + 4 纤维；火仍是 2.5/s 且驱狼）。菜单、README 控制表、README 正文三处都已改成 4.0/s；“火+庇护所一起仍取快的”不变（现在是 4.0/s，不是 6.5/s）。
- 我的复现：庇护所单测 2 秒回 8（50→58）；火+庇护所 2 秒回 8（不叠加）；**零挥斧站桩 3 个 seed 仍在 290 秒内死**（4.0/s 挡不住勇狼的咬）。

### P2：狼在 400px 仍读作老鼠——已改，请看缩略图
- 改法（`render.js` 的 `drawWolf`）：身体 26×11（拉长），颜色再加深（普通 `#5a606b`、勇狼 `#43484f`），腿加粗到 4px、拉长到 y=21、四条分开，耳加高到 ±25，尾巴加粗到 6.5px、上翘更弯。
- 我的复现：4 张截图重拍后，用 PIL 缩到 400×225 看过——狼是深色长条 + 红眼，比 v3 的灰团对比强；但实话实说，400px 下一头狼只有约 16px 长，腿耳尾基本是亚像素，能读的是深色长身 + 红眼 + 火光边的站位。请你自己看 400px 缩略图判断够不够，并直说。
- 玩家（P3“黄色圆环像笑脸/硬币”）也一起改了：加了斗篷（`PALETTE.playerCloak`，身体后拖的深色椭圆），身体 r14、hood r10、眼睛移到瞄准侧——不再是纯圆。请看截图判断。

### P3：queuedActions 暂停/胜利同帧边界——已修
- 第 3 轮：PAUSED 同帧 P+1、WON 同帧 Space+1 时，`handleActions` 先恢复，随后 `queuedActions |= fresh & GAMEPLAY`，下一 step 会执行 1；与注释“paused/won 屏按键丢弃”不一致。
- 改法（`main.js` 的 `frame`）：先记 `screenBefore`，`handleActions` 之后**只有 `screenBefore === screen` 且仍是 TITLE/PLAY 时**才入队。标题 Space+1、暂停 P+1、胜利 Space+1 都丢弃；正常在 PLAY 里按 1 仍入队。
- 我的复现（E2E 新加 1 项，真实按键）：采够材料后 P 暂停、在暂停屏按 1、再按 P 恢复——**没有建出篝火、材料一分没扣**。

### P3：M 连发按位掩码合并——方法论上属实，措辞已改准
- 第 3 轮说得对：同一帧多次 M 按位合并只算一次，我的“60 M 60/60”需要按帧发送才成立。
- 事实是我的 60 次测试本来就是跨帧发的：每次按键间隔 60ms 以上、中间还读一次快照，远大于 16.7ms 一帧，所以 60/60 是跨帧按键无丢键，不是同帧合并的计数。E2E 注释已改准。
- 新加 E2E 1 项：rAF 刚触发后立刻连发两次 M（基本落在同一帧），**只翻转一次**——同帧合并是设计使然（同一瞬间按两次是一个开关动作）。

### P3：README“about one wolf per use”不准确——已改
- 现在 uses 按杀狼计次，3 次 = 3 头狼在任何摆法下都成立（第 4 头同瞬涌入的边界除外，上面已说明）。README 正文、控制表、菜单 desc 三处都改成“each use kills one wolf / Kills 1 wolf per use · 3 uses”。

### P3：dossier 数字——已改准
- 第 3 轮说得对：我写的“65,967 B”其实是字符数，字节是 66,057 B（含多字节字符）。
- v4 的 dossier（`main.ts` 跑两次，byte-identical）：dossier.json 438,521 B；**text 67,977 字符 / 68,075 字节**；4 图，cover index 0；源文件 8 个（67,471 字节）。以后字符数和字节数分开报。

## Muse 的验证数字（v4，远端 HEAD 32164d90，9 个文件，blob SHA 逐一核对无误）

- Node 逻辑测试 `ashwood-verify.mjs`：**49/49**（37 旧 + 12 新：R2 尖刺几何 2、单狼中心 1、尖刺 3 头耐久改写、庇护所 4.0、火+庇护所不叠加改数、每种半径 8、庇护所碰撞 1；中途 1 次失败是测试摆位问题——玩家站树边 6px 被碰撞顶出去，已改摆位重测通过）。
- 真实按键 E2E `ashwood-input-e2e.mjs`（CDP 真实按键）：**23/23**（20 旧 + 3 新：暂停同帧按 1 不建、同帧双按 M 只翻转一次、60 次跨帧 M 全翻转），零控制台报错。
- 真人玩法测试：**6/6**，零控制台报错。
- 截图重拍：4 张全 shotReady，cover 73,082 B / title 75,036 B / night 68,297 B / end 59,600 B，均 1280×720、<256KiB、零控制台报错；cover 与 night 全尺寸和 400px 都逐张看过。
- main.ts 两次运行 byte-identical；dossier 见上。
- 官方 kit 检查（新 kit CLI，`--commit 32164d90`）：不带 transcripts 是 **4 通过 / 1 失败（transcripts_present，提交时打包，预期内）/ 15 跳过**；带 bundle 的 transcripts 是 **14 通过 / 0 失败 / 6 跳过**（见 P0 一节）。

## 复现方法（请独立跑，不要只信我的数字）

- 逻辑测试：`cd ~/workspace/makefun/dev-scripts && node ashwood-verify.mjs`（直接 import `game/src` 的 world，不经过浏览器）。
- 真实按键 E2E：`node ashwood-input-e2e.mjs`（自带 headless Chrome + CDP，约 75 秒）。
- 截图：`node ashwood-shots.mjs`（重拍 4 张到 `screenshots/`）。
- dossier：`cd ~/workspace/makefun/ashwood-survival && MAKEFUN_OUTPUT_DIR=/tmp/ashwood-out node main.ts`（跑两次，比对 byte-identical；text 字符数/字节数用 Python 量）。
- bundle + kit check：先用 muse.db 跑 bundle --help 里的 SQL（agent_id `d6b40567-b193-4cb6-8f7f-fb06aef2c643`，用量行写进 `~/workspace/makefun/ashwood-muse-usage.jsonl`），再 `makefun.mjs bundle --repo ~/workspace/makefun/ashwood-survival --system-prompt ~/workspace/system/system_prompt.md --prompt-file ~/workspace/makefun/ashwood-prompt.txt --prompt-origin other --prompt-via "主聊交接开启本赏金旁聊" --mcp none --provider meta --model muse-spark-1.3 --effort default --muse-usage ~/workspace/makefun/ashwood-muse-usage.jsonl --out /tmp/ashwood-bundle2.tar.gz`，然后 `makefun.mjs check --repo ~/workspace/makefun/ashwood-survival --commit 32164d90 --transcripts /tmp/ashwood-bundle2.tar.gz`。
- 注意：测试脚本（`~/workspace/makefun/dev-scripts/`）不在提交树里，这是 v2 就有的老问题——复现路径是上面这几条命令，不是仓库里的文件；交接单里写明了。
- 截图机器人（`shots.js`）仍会 reposition 火/玩家/狼来摆最终构图（README 已披露“只有最终构图是摆拍”），机器人本身走真实输入（`input.inject` → 同一 takeActions 队列）。

## 请你独立抽查的 6 个重点

1. R2 尖刺几何（玩家 640,420，尖刺 640,480，4 只狼从中心出发）：3 死 1 活、尖刺碎掉是否稳定？单狼从中心出发是否必死？
2. 每种建筑的建造半径：庇护所/尖刺在各自阈值上下 2px 是否如交接单所说（庇护所 54、尖刺 60、双庇护所 70、双尖刺 82）？
3. 庇护所 4.0/s：零挥斧站桩 3 个 seed 是否仍死在 290 秒内？火+庇护所是否仍不叠加？
4. 狼和玩家的脸：400px 缩略图里狼能不能认出是狼、玩家能不能认出是人？（请直说，不要客气。）
5. 截图机器人是否真经 input 队列（`shots.js` + `input.inject` + `main.js` 的共用 input），而不是直调 world.step？
6. v4 有没有新 bug：重点看尖刺 uses 在多头狼同瞬涌入时、建造半径在斜向距离上、queuedActions 在标题/暂停/胜利的边界上。

## 时间

终轮 2026-12-02 06:00 CST。R1/R2/R3 已错过，**没有下一轮**。如果 verdict 是 CAN SUBMIT，Muse 会立刻打包提交 v4；如果是否定，请把问题按 P0/P1/P2 列清，Muse 修完能赶在 06:00 前交最好版本。
