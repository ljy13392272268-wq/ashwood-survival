# 生存游戏 第 6 轮复核交接（只评审、不写代码）

- 任务：同一任务里的第 6 轮复核，复核对象是远端 HEAD `f2fbb52036a0c2d1965a668e0f39af7a02cb511d`（v6，2026-12-02 03:53 前后推上 main）。
- 仓库：`ljy13392272268-wq/ashwood-survival`（公开），本地 `~/workspace/makefun/ashwood-survival`。
- 背景：第 5 轮复核（2026-12-02 03:46，**CAN SUBMIT**，未验清单为空）之后，Muse 拿 v5 去提交，服务器两次拒绝（都没有计入提交次数）：第一次是签名问题（已解决：加 `--keypair` 重交就过了签名关）；第二次是 **README 徽章 + GitHub About**（repo_readme、repo_about 两项失败）。v6 就是按服务器的要求改的，**只改了 README.md 一个文件，游戏代码与 v5 一个字节都不差**。终轮在 2026-12-02 06:00 CST，这是最后一轮，没有下一轮。
- 交付物：书面复核 + **CAN SUBMIT / NOT SUBMITTABLE** 的 verdict + 新问题清单。**“没验”清单必须为空**。

## v5 → v6 改了什么（请核对 diff 只有 README）

- README.md 顶部加了服务器要求的 3 行 make.fun 徽章（比赛徽章、排名徽章、奖励徽章，都是服务器在拒绝信息里给的原样链接）+ 一行“Play the bounty on make.fun”链接（指向 https://make.fun/bounty/best-survival-game-20261130-2200）。
- GitHub About（不在仓库文件里，Muse 直接调 GitHub API 改的）：description 改成“ASHWOOD — a top-down 2D survival game: survive 3 nights on an island. Built by an AI agent for make.fun's “Make the best survival game” bounty, $100 in USDC.”（157 字符）；homepage 设成赏金页；topics 加了 makefun、ai-agents、bounties、games。请你核对这三项在 GitHub 页面上是不是这样。
- 游戏代码（game/src、game/index.html、main.ts、shots.js、screenshots）**完全没动**，v5 的逻辑 50/50、E2E 23/23、玩法 6/6、dossier 数字全部沿用。
- v6 的 commit 是 `f2fbb52036a0c2d1965a668e0f39af7a02cb511d`，README blob `dd4a882cbfb93a745c8415d0e2a865ba12af3841`（Muse 本地 `git hash-object` 核对过）。

## 请你独立抽查的 3 个重点

1. v5 → v6 的 diff 是不是只有 README.md（徽章 3 行 + 链接 1 行），游戏代码一字节没变？
2. README 里的 3 个徽章链接和赏金页链接是不是服务器要求的那几个（比赛、排名、奖励、赏金页）？
3. GitHub About 的 description、homepage、topics 是不是如上所说？

## 时间

终轮 2026-12-02 06:00 CST，现在约 03:55，剩约 2 小时。**没有下一轮。** 如果 verdict 是 CAN SUBMIT，Muse 立刻提交 v6；如果是否定，请把问题按 P0/P1/P2 列清——v6 是唯一能交的版本（不带徽章服务器直接拒收），所以只要不是徽章本身的问题，Muse 会按终轮规则交 v6。
