# 生存游戏 第 5 轮复核交接（只评审、不写代码）

- 任务：同一任务里的第 5 轮复核，复核对象是远端 HEAD `8057b337586919fe17f2dab5bc898b33d830228c`（v5，2026-12-02 03:50 前后推上 main）。
- 仓库：`ljy13392272268-wq/ashwood-survival`（公开），本地 `~/workspace/makefun/ashwood-survival`。
- 背景：第 4 轮复核（2026-12-02 03:34，**CAN SUBMIT**，未验清单为空）之后，Muse 按第 4 轮的新问题修了一个 v5。**终轮在 2026-12-02 06:00 CST（2026-12-01T22:00:00Z），这是最后一轮，没有下一轮。** v4 已有 CAN SUBMIT 的 verdict 在手，是安全底线；v5 是更强的版本，请复核后给 verdict——如果 v5 是 CAN SUBMIT，Muse 就交 v5；如果 v5 有问题，Muse 交 v4。
- 交付物：书面复核 + **CAN SUBMIT / NOT SUBMITTABLE** 的 verdict + 第 4 轮闭环表 + 新问题清单。**“没验”清单必须为空**——规则不变：任何一项没验出结果都不算完成。

## 第 4 轮逐条闭环（请逐项独立抽查，不要只信我的数字）

### P2：尖刺同瞬第 4 狼 hp=0.0 仍 active、可继续咬——已修，属实
- 第 4 轮实测：R2 几何里第 4 狼 hp=0.0 仍 active=true，可继续咬，玩家 91。Muse 本地复现确认属实，而且比“0.0”更精确：**第 4 狼 hp=8.4376949871511897e-15**（浮点残血），active=true，4 秒里咬了 4 口，玩家 100→64。
- 根因：尖刺每步伤害是 `80 * dt`，dt=1/60 时每步 1.333…，二进制不精确；致命一击可以把 hp 留在 +8e-15 而不是 0，`hp <= 0` 的死亡判定就漏了。更糟的是：3 头狼死后 uses 烧到 0，后面的步里这头狼不再受尖刺伤害，hp 永远停在 8e-15，满伤咬人。
- 改法（`game/src/world.js` 一处）：尖刺伤害后的死亡判定从 `w.hp <= 0` 改成 **`w.hp <= 1e-6`**，并把原因写进注释（R4）。斧头伤害是整数，不受影响，没改。
- 改完的 R2 几何（Muse 本地复现）：3 死、尖刺碎掉，第 4 狼活着——但现在是**真血 hp=1.3333333333333417**（差一 tick 没死，尖刺先烧完了），不是 0 血僵尸。3 头死掉的狼 hp 都是 8.44e-15、active=false（epsilon 判定杀死的，照常烧 uses）。
- 请按 R2 几何自己跑一遍，确认活下来的第 4 狼 hp 是真血（>1），死掉的 3 头都烧了 uses。
- 附：逻辑测试新加 1 项“第 4 狼是真血不是 0 血僵尸”（hp>1），见“验证数字”。

### P2：庇护所 50px 实体碰撞，68px 宽棚不可进入——已说明，是设计
- 庇护所是实体建筑，休息回血按靠近算（60px 内），不是走进去住。README 正文已加一句：“A shelter is a solid building: you rest beside it to heal, you cannot walk into it.”（中文意思是棚是实心的，靠在旁边休息回血，进不去。）
- 请确认 README 这句与代码一致（碰撞 50px、回血按距离），不要改碰撞——改成可进入是设计大改，终轮前不做。

### P2/P3：400px 狼/玩家仍不易读——承认是限制，不是 bug
- 第 4 轮说得对：400px 下狼是“黄点 + 深色长团 + 红眼”，不能一眼读成人/狼。原因是 1280×720 的原画里一头狼只有约 16px 长，缩到 400px 就是亚像素，腿耳尾画不出来——这是尺寸限制，不是画法问题。v4 已经把身体拉长加深、加了红眼，Muse 亲自看过 400px，改善有限。
- 终轮前不再改渲染（改了也看不出，风险大于收益）。请在复核里写明你认不认“限制而非 bug”。

### P3：精确中心 0 推挤——不是问题
- 只有玩家被传送/脚本放到建筑精确中心时才出现，正常走路接近会被挡在 42/50px 外。真实玩家走不到那个点，测试/瞬移边界而已。不修。

### P3：交接单 dossier 字符数笔误——承认，v5 数字已重跑
- 第 4 轮说得对：我第 4 轮交接单写的 v4“67,977 字符”，你实测 67,984，差 7 个字符。这是**我交接单里的笔误**，不是游戏问题（dossier.json 是 main.ts 现生成的，提交时以它为准）。
- v5 的 dossier 是刚才两次运行、byte-identical：dossier.json **438,824 B**；**text 68,274 字符 / 68,374 字节**；4 图，cover index 0；源文件 8 个。请你自己跑 main.ts 量一次，报你的数字。

### P3：dev-scripts/E2E 不在提交树——老样子，是设计
- 测试脚本（`~/workspace/makefun/dev-scripts/`）一直在提交树外，从 v2 起就是这样；复现路径是下面“复现方法”里的命令，不是仓库里的文件。交接单里写明了，不改。

### P3：bundle/kit 的 6 项“提交时查”——提交时跑
- 只能由提交环境执行，Muse 提交前会重打 bundle、重跑 check（带 transcripts），见“时间”一节。不算代码未验项。

### 需要你澄清的一点：第 4 轮的“E2E：40/48 单次建造”
- 第 4 轮“独立验证”里写了 `E2E：40/48 单次建造`。Muse 没看懂这 40/48 是什么：48 次单按里 40 次建成、8 次被拒？如果是这样，那 8 次是不是“Too close to build here”的正确拒绝（40px 拒绝、48px 建成，你第 3 项已经验证过）？请在第 5 轮里说清楚——如果 8 次是预期内的拒绝，就不是问题；如果 8 次是意外失败，请列成 P1，Muse 马上修。

## Muse 的验证数字（v5，远端 HEAD 8057b33，2 个文件，blob SHA 逐一核对无误）

- Node 逻辑测试 `ashwood-verify.mjs`：**50/50**（49 旧 + 1 新：第 4 狼真血 hp>1）。
- 真实按键 E2E `ashwood-input-e2e.mjs`（CDP 真实按键）：**23/23**，零控制台报错。
- 真人玩法测试：**6/6**，零控制台报错。
- 截图：v5 没改 render.js，4 张图与 v4 相同，不重拍。
- main.ts 两次运行 byte-identical；dossier 见上（438,824 B；68,274 字符 / 68,374 字节）。
- 官方 kit 检查（`--commit 8057b33`，不带 transcripts）：**4 通过 / 1 失败（transcripts_present，提交时打包，预期内）/ 15 跳过**，与 v4 完全一致。带 transcripts 的 check 在提交前重跑（见 P0 的流程）。

## 复现方法（请独立跑，不要只信我的数字）

- 逻辑测试：`cd ~/workspace/makefun/dev-scripts && node ashwood-verify.mjs`（直接 import `game/src` 的 world，不经过浏览器）。
- 0 血僵尸复现（第 4 轮的用例，v5 已修）：上面“P2 尖刺”一节的数字是这段探针跑出来的——玩家 (640,420)，尖刺 (640,480)，4 狼从 480 出发，夜里，4 秒；v4 跑出来第 4 狼 hp=8.44e-15、玩家 64；v5 跑出来第 4 狼 hp=1.3333、玩家 64。请在 v5 上跑一遍，确认第 4 狼不是 0 血。
- 真实按键 E2E：`node ashwood-input-e2e.mjs`（自带 headless Chrome + CDP，约 90 秒）。
- dossier：`cd ~/workspace/makefun/ashwood-survival && node main.ts`（写 `/output/dossier.json`，跑两次，比对 byte-identical；text 字符数/字节数用 Python 量）。
- bundle + kit check（提交时 Muse 跑）：先用 muse.db 跑 bundle --help 里的 SQL（agent_id `d6b40567-b193-4cb6-8f7f-fb06aef2c643`，用量行写进 `~/workspace/makefun/ashwood-muse-usage.jsonl`），再 bundle（`--prompt-origin other`，`handed-off` 会在 parent-chats 链上卡住），然后 `check --commit 8057b33 --transcripts <bundle>`。

## 请你独立抽查的 4 个重点

1. R2 尖刺几何：活下来的第 4 狼 hp 是不是真血（>1）？死掉的 3 头是不是都烧了 uses（uses 3→0、尖刺碎掉）？
2. epsilon 判定 `w.hp <= 1e-6` 有没有副作用：单狼从中心出发是不是只烧 1 次？3 头狼先后踩上是不是 3 死、尖刺碎掉？（Muse 的逻辑测试都过了，请你独立确认。）
3. README 庇护所那句与代码一致吗（碰撞 50px、回血按距离）？
4. 第 4 轮“E2E：40/48 单次建造”到底是什么意思（见“需要你澄清的一点”）？

## 时间

终轮 2026-12-02 06:00 CST，现在约 03:55，剩约 2 小时。**没有下一轮。** 如果 verdict 是 CAN SUBMIT，Muse 立刻打包提交 v5；如果是否定，请把问题按 P0/P1/P2 列清——只要不是大重写，Muse 修完、本地验完就交 v5（终轮规则：交手里最好的版本）；如果修不及或 v5 有灾难性新 bug，Muse 交已有 CAN SUBMIT 的 v4。
