# 实例：一次「新增一条内容块用例」的交付报告

> 这一份是**填好的样板**，取自本仓库的一次真实改动（把测试台从 demo 三条改成 63 条）。
> 注意它的结构：四节齐全、数字来自命令输出、每条发现都有 `文件:行`。

## 一、检查结果

```
npm run check:full   ✅ 21.8s
  lint               ✅
  tsc                ✅
  check:imports      ✅ 127 个文件
  check:cards        ✅ content-cards.generated.json 与源码一致
  test               ✅ 71 passed（4 个文件，9.7s）
  build              ✅ 主包 703.61 kB / gate chunk 214.55 kB，1.68s
  verify:dist        ✅ 主包 index-t9ohod2K.js 687 KB（上限 800 KB）；gate chunk gate-CLEUTIqb.js
  test:host          ✅ 2 passed（宿主已 tsc）
```

## 二、变更范围

```
git status：M 7 / ?? 9
web/src/gate/cases.ts              新增  63 条页面用例（48 契约 + 3 信封 + 6 投影 + 6 实验室）
web/src/gate/*.test.ts(x)          新增  4 个 vitest 文件 + host.test.ts
web/src/page/gate/index.tsx        改造  改用 src/gate，加快速模式与「只看失败」
web/src/router/routes.tsx          改造  /gate 改懒加载（主包 899 KB → 703 KB）
web/src/store/reducers/stream.ts   修改  fatal 时收口 running 条目
```

这次改动在解决：前端没有任何可回归的自动化资产，改一个 `readXxx` 只能靠「点一下、看一眼」。

## 三、评审发现

```
[阻断] 1 条
web/src/store/reducers/stream.ts:210  fatal 分支原来只改 status，界面会永远停在「进行中」；
                                      已加 items 收口（工具→unknown、思考→done、busy→false）。

[建议] 2 条
web/src/gate/cases.ts:214             「缺必填」派生规则优先削 items[0] 的必填子字段；
                                      数组根（TagCloud）走顶层字段，注释里要写清这个先后。
web/docs/testing.md:63                坏测试三型的「脆型」同时讲了两端（过窄/过宽），
                                      建议拆成两小节，否则读者容易只记住一半。

[提一句] 1 条
web/src/gate/env.ts:41                onCaughtError 传空函数，留一句注释说明为什么不打日志。
```

## 四、结论与下一步

- 结论：**建议先修 1 条阻断**（已修，见上），其余两条建议可以下一轮再动；
- 要看界面：`cd web && npm run dev` → `http://127.0.0.1:5173/gate`（测试页 63 条可逐条跑）；
- 未验证：宿主集成只跑了 faux 离线模型，没有对真实模型与真实 Bangumi 网络验证；
  客户端交互只在 jsdom 里验过，真实浏览器未测（这是既定取舍，见需求文档「明确不做」）。
