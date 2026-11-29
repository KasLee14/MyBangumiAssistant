/**
 * create_index 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { boolean, closed, text } from '../../catalog/schema-kit.js';
import { writeTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, positive, compact } from '../../contract/value.js';
import type { WriteExecute } from '../tool-kit.js';

export const definition = writeTool({
  name: 'create_index',
  description: "创建本账户目录，返回新目录ID；超时不会重发。",
  inputSchema: closed({ title: text(80, 1), description: text(10000), private: boolean }, ["title", "description"]),
});


export const execute: WriteExecute = async (_ctx, args, invocation) => {
  const { prepared, submit } = invocation;
  if (prepared) {
    const value = obj(await submit('/p1/indexes', 'POST', { title: args.title, desc: args.description, private: args.private }));
    return { id: positive(value.id) };
  }
  const response = obj(await submit('/p1/indexes', 'POST', compact({ title: args.title, desc: args.description, private: args.private })));
  return { submitted: true, id: positive(response.id) };
};
