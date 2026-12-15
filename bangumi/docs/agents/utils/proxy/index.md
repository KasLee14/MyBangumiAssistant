# proxy：代理策略

## 功能介绍

`AutoProxyManager` 是进程里唯一的代理判定器：按「环境变量 → Windows 系统代理（TTL 15s）→ 直连」的顺序发现代理，并按目标 URL 给出 `ProxyAgent`。Bangumi 客户端、Pi 传输、AniBT、AGE、浏览器与评测共用它；实例由 `launcher/setup/network.ts` 的 `proxyManager()` 建一次。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/proxy/index.ts` | 域入口：`AutoProxyManager`、`ProxyPolicy` / `ProxyResolution` | 跨域引用 |
| `bangumi/src/utils/proxy/proxy.ts` | `AutoProxyManager`：环境变量 → Windows 系统代理（TTL 15s）→ 直连；按代理地址缓存 `ProxyAgent`，`close()` 关连接池；`parseEnvProxy` / `parseWindowsProxy` / `resolveProxyForUrl` 是内部步骤 | 改代理发现顺序、排查「直连还是走代理」 |

## 规范

**1. 进程里只有一个 `AutoProxyManager`。**

- **规则**：由 `bangumi/src/utils/launcher/setup/network.ts` 的 `proxyManager()` 建一次，注入给 `BangumiClient` 与 Pi 传输；不新增手动代理参数。
- **为什么**：各建一份会让「环境变量 → 系统代理 → 直连」的判定分裂成两套，同一会话里数据请求与模型请求走不同线路。

**2. 跨域只从入口引用。**

- **规则**：外部用 `bangumi/src/utils/proxy/index.ts`，不写 `proxy/proxy.js` 这类直达内部文件的路径。
- **为什么**：入口是这个域「对外承诺什么」的唯一表达，内部改名才不会散落到别的域。

## 边界

不覆盖：上游请求、超时与错误码（[bangumi](../bangumi/index.md)）；传输装配与会话（[agent](../agent/index.md)、[launcher](../launcher/index.md)）；qBittorrent 的本机连接与设置（[qbittorrent](../qbittorrent/index.md)）。
