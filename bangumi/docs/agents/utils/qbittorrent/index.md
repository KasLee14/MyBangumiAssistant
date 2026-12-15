# qbittorrent：本机下载客户端

## 功能介绍

连接**本机** qBittorrent Web UI，提供登录、认证缓存、请求超时、任务查询、种子上传与磁力回退。首期只接受回环地址，不代理远程下载，也不把 WebUI 密码回传给浏览器。

设置落在 `<agentDir>/bgm-download-settings.json`，密码单独落在 `<agentDir>/bgm-download-secret.json`：Windows 用 DPAPI（CurrentUser）加密，其它平台退化为 0600 权限的本地文件。设置接口只回 `passwordSet`。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/qbittorrent/client.ts` | `QbClient`：`test()` / `add()` / `list()` / `pause()` / `resume()` / `delete()`，登录去重、SID 缓存、403/401 重登一次、超时与网络错误翻译成中文 `AppError`；停启接口按 qB 5.x 的 `stop/start` 优先、旧版 `pause/resume` 兜底；删除任务用 `/api/v2/torrents/delete`，`deleteFiles` 由调用方决定 | 改认证、请求重试、添加任务、任务字段、停启或删除 |
| `bangumi/src/utils/qbittorrent/settings.ts` | `readDownloadSettings` / `writeDownloadSettings` / `settingsFromPayload` / `readQbPassword` / `writeQbPassword` / `normalizeBaseUrl` | 改设置文件、密码存储或地址校验 |
| `bangumi/src/utils/qbittorrent/downloads.ts` | `sanitizeFolderName` / `folderNameFor` / `prepareSavePath` / `isInsideRoot`：Windows 非法字符、保留名、路径越界与建目录 | 改番名目录、保存路径规则 |
| `bangumi/src/utils/qbittorrent/torrents.ts` | `progressOf`：qB 状态名压成 `submitted` / `downloading` / `completed` / `paused` / `failed` | 改任务状态映射 |
| `bangumi/src/utils/qbittorrent/types.ts` | `DownloadSettings`、`QbTorrentInfo`、`AddTorrentInput` 与默认值 | 改设置或任务形状 |
| `bangumi/src/utils/qbittorrent/index.ts` | 域出口 | 跨域引用 |

## 规范

**1. 只连回环地址，URL 不带路径与账号。**

- **规则**：`normalizeBaseUrl` 只接受 `http(s)`、hostname 为 `127.0.0.1` / `localhost` / `[::1]`，拒绝 URL 内嵌用户名密码与 path。
- **为什么**：首期承诺就是本机下载；把地址放宽成任意 URL 会同时打开 SSRF 与远程凭据外发的口子。

**2. 密码不回传、不进日志。**

- **规则**：`DownloadSettingsView` 只给 `passwordSet`；设置保存入参的 `password` 缺省表示不改，空串表示清除；服务端错误文案不拼密码。
- **为什么**：前端、模型上下文与日志都不该看到 WebUI 密码。

**3. 认证失效与超时都要能重试。**

- **规则**：403/401 清掉 SID 后重登并重发一次；网络拒绝、超时、认证失败分别给 `QB_NOT_RUNNING` / `QB_TIMEOUT` / `QB_AUTH_FAILED`，添加任务超时后先按 hash 查询再判断是否失败。
- **为什么**：qB 重启会丢会话；超时可能只是任务已接收但应答慢，直接记失败会造成重复提交。

## 边界

不覆盖：订阅规则、去重与调度（[downloads](../downloads/index.md)）；订阅文件读写（[web](../web/index.md)）；启动或停止 qBittorrent 进程、系统通知与云盘转存。停启只做单任务暂停与继续，不改全局队列参数；删除只由 downloads 域的「移出」调用，是否连带删文件由调用方传入的勾选项决定。
