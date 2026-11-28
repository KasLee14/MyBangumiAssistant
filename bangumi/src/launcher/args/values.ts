/** 单值校验规则：阈值只写一份，避免解析与帮助文案漂移。 */

/** `--timeout` 的合法区间，与帮助文案里的 1000～300000 一致。 */
export function isTimeoutMs(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 1000 && value <= 300_000;
}

/** `--port` 的合法区间。 */
export function isPortNumber(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 1 && value <= 65535;
}
