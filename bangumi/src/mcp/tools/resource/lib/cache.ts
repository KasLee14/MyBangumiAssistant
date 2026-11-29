import type { AccessContext } from '../../../contract/access-context.js';
import type { ObjectValue } from '../../../contract/value.js';
import type { CachedResource, ResourceData } from '../../../contract/resource/resource-contract.js';
import { ResourceStore } from './resource-store.js';

/**
 * 轮次资源缓存
 *
 * 职责：持有资源引用、原始响应与完整值投影，并维护「清缓存」与「代际递增」这一对不变量。
 * 边界：只做本连接的缓存与失效；读取轮次、账户与 NSFW 判定都在调用方，不在这里判断能不能读。
 *
 * 为什么要有这个类：清缓存必须同时递增代际，否则迟到的读取结果会被当成有效缓存继续用。
 * 之前这条不变量在服务里手写了三处，漏一处就静默出错；现在只有 invalidate() 能改代际。
 */
export class ResourceCache {
  private readonly store = new ResourceStore();
  private generation = 0;
  private readonly fullValues = new WeakMap<ObjectValue, ObjectValue>();

  get epoch(): number { return this.generation; }

  put(sourceTool: string, value: ResourceData, raw: unknown, turnId: string, accessContext: AccessContext, bindingKey?: string): string {
    return this.store.put(sourceTool, value, raw, turnId, accessContext, bindingKey);
  }
  get(ref: string, turnId: string): CachedResource { return this.store.get(ref, turnId); }
  getRaw(key: string): { raw: ResourceData; context: AccessContext } | undefined { return this.store.getRaw(key); }
  putRaw(key: string, raw: ResourceData, context: AccessContext, turnId: string): void { this.store.putRaw(key, raw, context, turnId); }
  bindingKey(ref: string): string | undefined { return this.store.bindingKey(ref); }

  /** 完整值只在本连接内供宿主投影；模型只看到投影后的字段。 */
  rememberFull(value: ObjectValue, full: ObjectValue): void { this.fullValues.set(value, full); }
  fullOf(value: ObjectValue): ObjectValue | undefined { return this.fullValues.get(value); }

  /** 唯一能改代际的入口：清掉（整库或指定轮次）并让所有在途读取作废。 */
  invalidate(turnId?: string): void {
    this.store.clear(turnId);
    this.generation += 1;
  }
  isStale(epoch: number): boolean { return epoch !== this.generation; }
}
