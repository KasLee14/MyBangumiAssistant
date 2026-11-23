import type { GateOwner } from '../../../gate/engine';

/**
 * 「这一组用例守的是哪个文件」。
 *
 * 手写一张小表，而不是去解析源码的 import 图与符号表：解析器要为一个提示语付出一整套编译器
 * 依赖，而这里只有三条固定规则 + 一条按 kind 拼路径的规则，改错了人一眼能看出来。
 *
 * **它只是导览，不是事实来源**：真值永远是文件本身，所以这里刻意不给行号——行号会立刻过期，
 * 过期之后人就会开始怀疑「是不是我看错了文件」。
 */
export function targetOf(owner: GateOwner | undefined): string {
  if (owner === undefined) return '';
  if (owner.group === 'component') return `components/content/${owner.kindName}.tsx`;
  switch (owner.id) {
    case 'scenario:envelope': return 'components/content/index.tsx（分发器 + 错误边界）';
    case 'scenario:session': return 'store/reducers/stream.ts · utils/turns.ts';
    case 'scenario:lab': return 'utils/labDraft.ts';
    default: return '';
  }
}
