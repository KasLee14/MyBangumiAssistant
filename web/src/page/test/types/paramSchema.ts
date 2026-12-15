/**
 * 参数 schema 类型
 *
 * 职责：描述解析器从接口生成的字段树。
 * 边界：只描述类型，不包含示例值。
 */

/** 参数类型 */
export type ParamTypeKind = 'string' | 'number' | 'boolean' | 'enum' | 'array' | 'object' | 'json';

/** 参数类型节点 */
export interface ParamType {
  /** 类型种类 */
  readonly kind: ParamTypeKind;
  /** 是否可空 */
  readonly nullable?: boolean | undefined;
  /** 枚举值 */
  readonly values?: readonly (string | number | boolean)[] | undefined;
  /** 数组项 */
  readonly item?: ParamType | undefined;
  /** 对象字段 */
  readonly fields?: readonly ParamField[] | undefined;
}

/** 参数字段 */
export interface ParamField {
  /** 字段名 */
  readonly name: string;
  /** 是否必填 */
  readonly required: boolean;
  /** 字段类型 */
  readonly type: ParamType;
}

/** 一个接口的参数 schema */
export interface ParamSchema {
  /** 接口名 */
  readonly interface: string;
  /** 顶层字段 */
  readonly fields: readonly ParamField[];
}

/** 种类到 schema 的映射 */
export type ParamSchemaMap = Readonly<Record<string, ParamSchema>>;
