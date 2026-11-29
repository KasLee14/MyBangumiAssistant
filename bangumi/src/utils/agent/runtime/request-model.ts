/**
 * 请求实际模型登记
 *
 * 职责：把「本次请求实际使用的模型」记在请求上下文对象上，供展示工具读取。
 * 边界：只维护 WeakMap；谁写（请求绑定）与谁读（提供方包装）由调用方决定。
 */
import type { Api, Model, TranscriptContext } from '@earendil-works/pi-ai';

const targets = new WeakMap<object, (model: Model<Api>) => void>();

/** 请求前绑定本轮模型回调；同一请求可能带多条消息，两条路径都登记。 */
export function rememberRequestModelTarget(
  context: TranscriptContext,
  setModel: (model: Model<Api>) => void,
): void {
  targets.set(context, setModel);
  targets.set(context.messages, setModel);
}

/** 把本次请求实际使用的模型登记给扩展；未绑定则静默跳过。 */
export function useActualRequestModel(
  context: TranscriptContext,
  model: Model<Api>,
): void {
  (targets.get(context) ?? targets.get(context.messages))?.(model);
}
