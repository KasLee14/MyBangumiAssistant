/**
 * 视图 schema 虚拟模块
 *
 * 职责：声明模板与结果 schema 虚拟模块的类型。
 * 边界：只做类型声明，不产生运行时。
 */
declare module 'virtual:template-schemas' {
  /** 模板 id 到 schema 的映射 */
  const schemas: import('@noir/test-workbench').ParamSchemaMap;
  export default schemas;
}

declare module 'virtual:result-schemas' {
  /** 结果种类到 schema 的映射 */
  const schemas: import('@noir/test-workbench').ParamSchemaMap;
  export default schemas;
}
