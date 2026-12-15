/** 阶段 2：建首个运行时，再按入口分派。 */
import { WebServices } from '../../web/index.js';
import type { LauncherHost } from '../host.js';
import { runPiEntry } from './pi.js';
import { printModels, startRuntime } from './runtime.js';
import { runWeb } from './web.js';

/** 入口分派：建首个运行时，再按入口二选一。 */
export async function runEntry(host: LauncherHost): Promise<number> {
  /** 建运行时：先装配首个运行时并交给宿主登记所有权，Web 新会话之后复用它。 */
  const runtime = await startRuntime(host);
  /** 业务服务：模型运行时就位后创建，工具面与 Web 接口共用同一份订阅、下载与 AGE 事实。 */
  host.servicesRef.current ??= new WebServices({
    agentDir: host.agentDir,
    modelRuntime: runtime.services.modelRuntime,
    onSubscriptionsChanged: items => {
      host.webSessions?.subscriptionsChanged(items);
    }
  });
  /** 模型列举：--list-models 只打印清单就结束，不进入任何会话入口。 */
  if (host.args.listModels) {
    /** 清单输出：按可选过滤串把 provider/id 逐行写到 stdout。 */
    printModels(runtime, host.args.listModels);
    /** 正常退出：列举不是会话，结束即成功。 */
    return 0;
  }
  /** 网页入口：仅 web 子命令：比如node dist/src/main.js web会走到这里。 */
  if (host.web !== undefined)
    /** 网页分派：起回环 HTTP/SSE 与多会话登记，等终端关闭后返回成功。 */
    return await runWeb(host, runtime, host.web);
  /** 原生分派：其余情况交给 Pi 原生入口，由它判定 rpc 还是单次输出。 */
  return await runPiEntry(host, runtime);
}
