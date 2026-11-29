# strategies：应用自带 Skill

> 覆盖 `bangumi/src/strategies/` ｜ 核对 2026-11-29

## 功能介绍

应用自己的 Skill 集合。`native-skills.ts` 用 Pi 原生 `loadSkills` 且 `includeDefaults: false`，**只加载** `bangumi/src/strategies/skills/`；`createSkillReadTool` 把 Pi 原生 `read` 的 `operations` 收紧到该目录下的 `.md`。

构建时 `scripts/copy-strategy-skills.mjs` 会先删掉 `dist/src/strategies/skills` 再整目录拷贝——避免已删除的 Skill 仍被发现。

当前 5 个 Skill：

| Skill | 用途 |
|---|---|
| `bangumi-query` | 查询类任务的操作指引 |
| `bangumi-recommend` | 推荐类任务的操作指引 |
| `bangumi-index` | 目录（index）相关操作 |
| `bangumi-anime-progress` | 动画进度更新 |
| `bangumi-community-read` | 社区内容读取 |

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/strategies/native-skills.ts` | `APPLICATION_SKILLS_DIR` / `loadApplicationSkills` / `createSkillReadTool` | 改加载规则、读取范围 |
| `bangumi/src/strategies/skills/<名>/SKILL.md` | 单个 Skill 的说明与操作步骤 | 加/改 Skill |
| `bangumi/scripts/copy-strategy-skills.mjs` | 构建期把 Skill 目录复制进 `dist` | 改复制规则 |

## 规则

**1. 只加载应用目录，不含 Pi 默认 Skill。**

- **规则**：`includeDefaults: false` 且 `skillPaths: [APPLICATION_SKILLS_DIR]`。
- **为什么**：Pi 自带 Skill 面向通用编码任务，与本应用的 Bangumi 领域无关；混进来会让模型按编码习惯操作。
- **后果**：模型用「读文件改代码」的方式处理 Bangumi 数据。

**2. `read` 只能读 Skill 目录里的 `.md`。**

- **规则**：`createSkillReadTool` 用 `realpath` 解析后校验路径落在 `APPLICATION_SKILLS_DIR` 内、扩展名为 `.md`。
- **为什么**：模型手里的 `read` 若可读任意路径，等于给了它一个绕过工具层的文件读取通道。
- **后果**：会话文件、凭据或仓库其它文件被读进上下文。

**3. 删 Skill 要重新构建。**

- **规则**：`copy-strategy-skills.mjs` 先删目标目录再整目录拷贝；改完跑 `npm run build`。
- **为什么**：只增不删的复制会让已删除的 Skill 继续出现在 `dist` 里并被发现。
- **后果**：删掉的 Skill 还在生效，排查时找不到来源。

## 边界

不覆盖：Skill 读取工具的注册（`agent/extension/tools/skill.ts`）、Pi 的 `loadSkills` 实现（在 `pi/`）、其余工具（[mcp](../mcp/index.md)）。
