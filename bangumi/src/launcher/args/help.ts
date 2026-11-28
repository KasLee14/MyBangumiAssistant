/** `--help` / `-h` 的全部文案；默认端口取自选项清单。 */
import { VERSION } from "@earendil-works/pi-coding-agent";
import { DEFAULT_WEB_PORT } from "./specs.js";

/** 入口帮助全文，由 --help / -h 打印 */
export const help = `MyBangumiAssistant · Pi ${VERSION}
用法：my-bangumi-assistant [Pi 参数] [消息]
      my-bangumi-assistant web [--port 8787] [--no-open] [Pi 参数]
      my-bangumi-assistant trace-analyze <某次 trace 目录>

  web                     启动本机浏览器 Web 终端；默认自动打开带令牌的地址
  --port <端口>           Web 终端端口，默认 ${DEFAULT_WEB_PORT}，被占用时顺延
  --no-open               只打印地址，不自动打开浏览器
  --print, -p <消息>       Pi 单次文本输出
  --mode json|rpc         Pi 原生 JSON 事件或 RPC
  --provider <提供方>     Pi models.json 中的提供方
  --model <模型>          Pi 模型名或 provider/model
  --thinking <级别>       off/minimal/low/medium/high/xhigh/max
  --continue, -c          继续最近的 Pi 会话
  --session <路径或ID>    恢复指定 Pi 会话
  --no-session           内存会话
  --list-models          列出 Pi 模型
  --data-dir <目录>      隔离登录和 Pi 数据（或 BANGUMI_PI_HOME）
  --trace local|off      独立 tracelog，默认 local（或 BANGUMI_TRACE）
  --trace-dir <目录>     日志根目录，默认数据目录/tracelog（或 BANGUMI_TRACE_DIR）
  --proxy <地址>         显式 HTTP/HTTPS 代理
  --direct               显式直连，关闭自动发现
  --timeout <毫秒>       Bangumi 请求超时，默认 60000

交互命令：/bangumi-login、/bangumi-login-status、/bangumi-logout。
模型、会话恢复、分支和压缩使用 Pi 原生 /model、/resume、/tree、/compact。
模型配置保存在数据目录的 pi/models.json，密钥使用环境变量引用。
`;
