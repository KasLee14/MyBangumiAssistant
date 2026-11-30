/**
 * 工具族词汇：跨端共享的粗分类
 *
 * 职责：定义工具族字面量联合，宿主声明与浏览器图标共用一份。
 * 边界：只服务呈现，不含工具清单、实现与任何运行时依赖。
 */
export type ToolFamily =
  | 'calendar'
  | 'search'
  | 'candidate'
  | 'detail'
  | 'image'
  | 'list'
  | 'single'
  | 'write'
  | 'batch'
  | 'tools';
