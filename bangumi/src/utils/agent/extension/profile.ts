/**
 * 本人账号段注入
 *
 * 职责：每轮把设置里的 Bangumi 账号写进系统提示词段，让模型知道「我」是谁。
 * 边界：只读配置；未配置时给引导句，不碰工具与网络。
 */
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';

/** 系统提示词段标签，Pi 会包成 <user_profile> */
const TAG = 'user_profile';

/** 未配置账号时的引导句 */
const UNCONFIGURED = '用户还没有配置自己的 Bangumi 账号。当用户用「我」「我的收藏」指代自己时，先问一次 Bangumi 用户名（也可以提示他到设置里填写），不要猜测账号。';

/** 已配置账号时的说明；强调 username 与昵称的区别 */
function configured(username: string): string {
  return `用户已在本机设置里配置自己的 Bangumi 账号：${username}。这是 username，不是昵称；主页是 https://bgm.tv/user/${username}。当用户用「我」「我的收藏」「我最近看的」「我的喜好」指代自己时，指的就是这个账号：直接用它调用 get_user_collections，不要反问用户名。`;
}

/** 装载本人账号段：每轮开始时刷新，设置保存后下一轮即生效 */
export function installUserProfile(pi: ExtensionAPI, readUsername: () => string | null): void {
  pi.on('before_agent_start', (event) => {
    const username = readUsername();
    event.systemPromptOptions.sections = {
      ...event.systemPromptOptions.sections,
      [TAG]: username === null ? UNCONFIGURED : configured(username),
    };
  });
}
