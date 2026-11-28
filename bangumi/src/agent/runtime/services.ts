/**
 * Pi 服务装配
 *
 * 职责：建隔离的设置，并把扩展工厂接进 Pi 的会话服务。
 * 边界：目录、鉴权与模型运行时由调用方传入；工具可见集在 session.ts；
 * 轮次判定在 turn.ts；这里只负责「服务怎么建起来」。
 */
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import {
  createAgentSessionServices,
  ModelRuntime,
  SettingsManager,
} from '@earendil-works/pi-coding-agent';
import { loadApplicationSkills } from '../../strategies/native-skills.js';
import type { RecoveryController } from '../../output/recovery/recovery.js';
import { SYSTEM_PROMPT } from '../extension/prompt.js';
import type {
  BangumiRuntimeOptions,
  SessionServices,
} from './types.js';

/** 一次会话装配的共享作用域：设置、恢复预算与扩展句柄都从这里取。 */
export interface SessionScope {
  options: BangumiRuntimeOptions;
  cwd: string;
  agentDir: string;
  modelRuntime: ModelRuntime;
  settings: SettingsManager;
  recovery: RecoveryController;
  services: SessionServices;
  /** 扩展工厂里捕获的 Pi 扩展句柄；扩展未载入时为 undefined。 */
  extension(): ExtensionAPI | undefined;
}

/** 建 Pi 服务前已就位的依赖；services 与 extension 由 openServices 补上。 */
export type SessionBase = Pick<
  SessionScope,
  'cwd' | 'agentDir' | 'modelRuntime' | 'settings' | 'recovery'
>;

/** 隔离目录里的设置；重试交给 Pi 会话层，Provider 层不再叠加。 */
export function openSettings(
  cwd: string,
  agentDir: string,
): SettingsManager {
  // 项目配置不自动载入；用户模型/终端/压缩设置只使用隔离的 Pi 目录。
  const settings = SettingsManager.create(cwd, agentDir, {
    projectTrusted: false,
  });
  // 持久化开关，避免 Pi 保存模型/思考设置时重建有效配置而丢失临时 override。
  if (!settings.getRetryEnabled()) settings.setRetryEnabled(true);
  settings.applyOverrides({
    retry: { enabled: true, provider: { maxRetries: 0 } },
    transport: "sse",
  });
  return settings;
}

/** 建 Pi 服务并把扩展工厂接进去；扩展句柄在工厂被调用后才存在。 */
export async function openServices(
  options: BangumiRuntimeOptions,
  base: SessionBase,
): Promise<SessionScope> {
  let extension: ExtensionAPI | undefined;
  const services = await createAgentSessionServices({
    /* 会话工作目录：解析项目级资源与相对路径都以它为基准 */
    cwd: base.cwd,
    /* 隔离的 Pi 数据目录：auth.json、models.json 与落盘会话都在这里，不读用户全局配置 */
    agentDir: base.agentDir,
    /* 复用的模型运行时；不传则这里新建一个，会重读密钥并丢掉已注入的 HTTP 传输 */
    modelRuntime: base.modelRuntime,
    /* 复用的设置实例；不传则这里按 cwd/agentDir 新建，openSettings 做的 retry/transport 覆盖会丢 */
    settingsManager: base.settings,
    /* 资源加载选项；cwd/agentDir/settingsManager 由上层补齐，这里不再重复 */
    resourceLoaderOptions: {
      /* 内联扩展：不落盘，随本次装配注册 */
      extensionFactories: [
        {
          /* 启动扩展列表与错误信息里显示的名字 */
          name: "bangumi",
          /* 加载时收到的 ExtensionAPI 句柄：先留作入口，再注册恢复控制器与应用扩展 */
          factory: (pi) => {
            extension = pi;
            base.recovery.register(pi);
            options.extension(pi);
          },
        },
      ],
      /* 不加载 Pi 目录与项目里的其它扩展文件，只保留上面的内联工厂 */
      noExtensions: true,
      /* 不整体禁用 Skills 发现（true 会跳过默认路径扫描）；实际列表由下面的 skillsOverride 收口 */
      noSkills: false,
      /* 不加载提示词模板（斜杠命令）资源 */
      noPromptTemplates: true,
      /* 不加载 AGENTS.md 等项目上下文文件，避免把用户工作目录的指令注入系统提示词 */
      noContextFiles: true,
      /* 替换默认 skills 结果：只给应用自带的策略目录（includeDefaults: false），不混入 Pi 全局 skills */
      skillsOverride: () => loadApplicationSkills(base.cwd, base.agentDir),
      /* 替换 Pi 默认系统提示词；宿主只用这一份常量，扩展工厂也引用它 */
      systemPrompt: SYSTEM_PROMPT,
    },
  });
  const errors = services.resourceLoader.getExtensions().errors;
  if (errors.length) throw new Error("Bangumi 扩展载入失败。");
  return { ...base, options, services, extension: () => extension };
}
