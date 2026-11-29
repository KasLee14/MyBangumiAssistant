/**
 * collect_character 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, id } from "../../catalog/schema-kit.js";
import { writeTool } from "../tool-kit.js";
import { AppError } from "../../../support/errors.js";
import { obj, positive, compact } from "../../contract/value.js";
import type { WriteExecute } from "../tool-kit.js";

export const definition = writeTool({
  name: "collect_character",
  description: "新增当前账户的角色收藏；宿主授权和独立回读必需。",
  inputSchema: closed({ character_id: id }, ["character_id"]),
});

export const execute: WriteExecute = async (ctx, args, invocation) => {
  const { guard, prepared, submit } = invocation;
  if (prepared) {
    const id = positive(args.character_id);
    if (prepared.target.id !== id || prepared.target.kind !== "character")
      throw new AppError("STALE_PREVIEW", "收藏实体与冻结计划不一致。");
    await submit(`/p1/collections/characters/${id}`, "PUT");
    return { id };
  }
  await submit(`/p1/collections/characters/${args.character_id}`, "PUT");
  return { submitted: true, id: args.character_id };
};
