# styles：主界面皮肤

## 功能介绍

`web/src/page/mainPage/styles/` 是主界面专有的七件皮肤，由 `web/src/main.tsx` 在令牌层之后、`content.css` 之前按固定顺序引入（顺序契约见 [../../../styles/index.md](../../../styles/index.md) 规则 6）。

七件都只新增 `.app*` / `.me*` / `.eval*` 类，不覆写共享原语（前缀分区见 [../../../styles/index.md](../../../styles/index.md) 规则 3）；令牌一律取自 `web/src/styles/base/`。

## 索引

按场景找：骨架与会话流看 `frame.css`，输入区看 `composer.css`，会话内提示看 `cards.css`，弹窗看 `modal.css`，测试台看 `eval.css`（见 [../index.md](../index.md) 的「按场景分流」）。

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `frame.css` | 页面框架与会话区：`.appFrame` 网格与两列骨架、侧栏各行（含已归档入口与收起箭头）、会话菜单浮窗 `.appSessionMenu` 与菜单行、会话头与滚动体、轮次与气泡、轮首头行（`.procHead*`）与过程折叠块、运行状态行（`.runStatus*`）、轮尾（`.turnFoot*` 与用量浮层）、turn 导轨、空会话首屏；悬停规则收在 `@media (hover: hover)` 里，触摸设备不粘 hover；末尾含 `prefers-reduced-motion` 降级段。**`.appFrame` 与 `.appConversation` 是两页共用的外壳类，Agent 配置页也挂它们**，改这两个类会同时改两页 | `web/src/page/mainPage/styles/frame.css` | 改两列骨架、侧栏、会话菜单浮窗、会话流、轮次 chrome 或首屏形态 |
| `launch.css` | 开屏扫光、沿银粉接缝移动的光带（前后端独立计时）、字标与图标落位、主界面分批入场 | `web/src/page/mainPage/styles/launch.css` | 改开屏动画与时序 |
| `composer.css` | 输入区与浮层：输入卡与 `.appGlow` 玻璃填充、上沿点阵猫娘、发送键、命令弹窗、思考强度菜单、读数浮层 | `web/src/page/mainPage/styles/composer.css` | 改输入卡形态或它的浮层 |
| `cards.css` | 接管会话内提示行 | `web/src/page/mainPage/styles/cards.css` | 改提示行形态 |
| `me.css` | 我的 Bangumi 主页：**白底**页面、标题行、账号卡（真实头像裁圆）与统计、页签、收藏行（封面 58px，悬停抬升 / 按下回落）、shimmer 骨架屏、空状态卡，以及侧栏「我的 Bangumi」导航行；行内标题宽度按 85% / 70% / 30% 三级限宽 | `web/src/page/mainPage/styles/me.css` | 改主页或侧栏导航行形态 |
| `modal.css` | 弹窗：`.modalOverlay` + `.modalSurface` 共享表面、`modalIn` 入场（关闭立即卸载，没有退场动画）、`.dlg*` 内容骨架 | `web/src/page/mainPage/styles/modal.css` | 改弹窗表面、入场或表单骨架 |
| `eval.css` | 测试台的结果与指标部分：三段比例条（宽度由 `--eval-share` 决定）、用例行状态点、结果卡与弹窗内排版；浮标与浮层面板的材质和几何已移到共享 `styles/dock.css` | `web/src/page/mainPage/styles/eval.css` | 改测试台的指标条、结果卡或弹窗内容排版 |

## 规则

### 单一真相源

**1. 玻璃材质只有一处。**

- **规则**：浮起层的材质（底色 + 模糊）由 `.appGlass`（`web/src/styles/common.css`）一处提供；本页的 `.modalSurface`（弹窗表面）与收起态气泡只管几何、描边与定位，不再自己写底色或模糊。材质需要放在子层时，也只在 `.appGlass` 那一层调整。
- **为什么**：四个弹窗与两个气泡共用同一份材质，改材质不必翻多个文件，也不会漏。
- **后果**：在 `.modalSurface` 里再写一遍底色或模糊，会与 `.appGlass` 双重叠加（表现为比设计更暗、模糊更重），且下次改材质时这一处必然被漏掉。
