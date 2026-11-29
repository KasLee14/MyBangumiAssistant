import { AppError, diagnosedError } from '../../../../support/errors.js';
import { createErrorDiagnostic } from '../../../../support/error-diagnostic.js';
import { findToolDefinition, validateToolArguments } from '../../../catalog/catalog.js';
import type { McpRequestOptions, McpTransport } from '../../../upstream/transport.js';
import { preparedBaseline } from '../../../contract/prepared.js';
import { browseSourceWindow } from '../../../contract/subject/subject-output.js';
import { isDeepStrictEqual } from 'node:util';
import type { AccessContext } from '../../../contract/access-context.js';
import { batchPreparation } from '../../../contract/batch-context.js';
import { PersonCandidates } from '../../../contract/candidate/person-candidates.js';
import { requireBrowseCoverage, searchFilter } from '../../../catalog/search-capabilities.js';
import { planRead } from './read-routing.js';
import type { CandidateBinding } from '../../../contract/candidate/candidate-store.js';
import { CandidateQuery } from '../../../contract/candidate/candidate-query.js';
import { AsyncLocalStorage } from 'node:async_hooks';
import type { CandidateStore } from '../../../contract/candidate/candidate-store.js';
import { CandidateReaders } from '../../candidate/lib/candidate-readers.js';
import { RelationQuery } from '../../relation/lib/relation-query.js';
import type { CandidateLineageResponse } from '../../../contract/relation/relation-contract.js';
import { candidatePresentationSet } from '../../candidate/lib/candidate-presentation.js';
import { prepareCandidateOutput } from '../../candidate/lib/candidate-output.js';
import { effectiveCandidateOutputArgs } from '../../../contract/candidate/candidate-output-contract.js';
import type { CandidateOutputArgs } from '../../../contract/candidate/candidate-output-contract.js';
import type { McpWriteGuard } from '../../../contract/write-guard.js';
import { obj, compact } from '../../../contract/value.js';
import type { ObjectValue } from '../../../contract/value.js';
import { canonicalCollection, canonicalEpisode, canonicalIndex, canonicalRelated, canonicalSubject } from '../../subject/lib/canonical.js';

/**
 * 只读工具分派
 *
 * 职责：把 55 个只读工具名映射到固定上游路径、分页语义与响应校验；候选、关系、社区工具委托给各自子域。
 * 边界：只做「工具名 → 一次读取」的路由与形状校验；身份、NSFW、缓存与写授权都在外层（scope / operation / 写入边界）。
 */

export type ReadDispatchDeps = import('../../tool-kit.js').ToolContext;
export interface ReadDispatch {
  dispatch(name: string, argumentsValue: unknown, context: AccessContext, signal?: AbortSignal, guard?: McpWriteGuard): Promise<unknown>;
}
export function createReadDispatch(deps: ReadDispatchDeps): ReadDispatch {
  return { dispatch: (name, argumentsValue, context, signal, guard) => dispatch(deps, name, argumentsValue, context, signal, guard) };

async function dispatch(deps: ReadDispatchDeps, name: string, argumentsValue: unknown, context: AccessContext, signal?: AbortSignal, guard?: McpWriteGuard): Promise<unknown> {
  const args = validateToolArguments(name, argumentsValue); const definition = findToolDefinition(name);
  signal?.throwIfAborted();
  if (definition.effect === 'write') {
    if (!guard || typeof guard.accountId !== 'number' || !Number.isSafeInteger(guard.accountId) || guard.accountId < 1) throw new AppError('AUTHORIZATION_REQUIRED', '写入需要宿主绑定账户及具体操作的授权。');
    if (guard.batchPreparation) {
      const snapshot = batchPreparation(guard.batchPreparation);
      if (snapshot.tool !== name || !isDeepStrictEqual(snapshot.args, args)) throw new AppError('STALE_PREVIEW', '批次提交与冻结工具及参数不一致。');
      guard = { ...guard, batchPreparation: snapshot };
    }
    else if (guard.prepared === undefined) await deps.assertAccount(guard.accountId, signal);
    else guard = { ...guard, prepared: preparedBaseline(guard.prepared) };
    return deps.write(name, args, guard, signal);
  }
  throw new AppError('UNKNOWN_TOOL', '工具没有固定 API 映射。');
}
}
