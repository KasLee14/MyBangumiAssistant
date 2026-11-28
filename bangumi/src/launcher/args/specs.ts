/** 命令行选项清单：标识与取值规则集中在这里，扫描逻辑在 parse.ts。 */
export const DEFAULT_WEB_PORT = 8787;

/** 透传给 Pi 的选项；不在本表里的 `-` 开头参数视为未支持。 */
export const PI_PASSTHROUGH_FLAGS = new Set([
  "--help",
  "-h",
  "--version",
  "-v",
  "--print",
  "-p",
  "--mode",
  "--continue",
  "-c",
  "--session",
  "--no-session",
  "--session-dir",
  "--name",
  "-n",
  "--provider",
  "--model",
  "--thinking",
  "--list-models",
  "--tui-mode",
  "--use-theme",
  "--verbose",
]);

/** 由本应用消费、必须带值的选项。 */
export const APP_VALUE_FLAGS = [
  "--data-dir",
  "--timeout",
  "--proxy",
  "--trace",
  "--trace-dir",
];
