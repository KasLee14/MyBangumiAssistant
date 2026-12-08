/** 装配子目录出口：目录、隔离、会话与网络。 */
export { ensureDirs, sessionPaths, type SessionPaths } from './paths.js';
export { preparePiEnvironment } from './isolation.js';
export { openSession } from './session.js';
export { openTransport, proxyManager } from './network.js';
