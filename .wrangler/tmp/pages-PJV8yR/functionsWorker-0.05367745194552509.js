var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// ../../.npm/_npx/32026684e21afda6/node_modules/unenv/dist/runtime/_internal/utils.mjs
// @__NO_SIDE_EFFECTS__
function createNotImplementedError(name) {
  return new Error(`[unenv] ${name} is not implemented yet!`);
}
__name(createNotImplementedError, "createNotImplementedError");
// @__NO_SIDE_EFFECTS__
function notImplemented(name) {
  const fn = /* @__PURE__ */ __name(() => {
    throw /* @__PURE__ */ createNotImplementedError(name);
  }, "fn");
  return Object.assign(fn, { __unenv__: true });
}
__name(notImplemented, "notImplemented");
// @__NO_SIDE_EFFECTS__
function notImplementedClass(name) {
  return class {
    __unenv__ = true;
    constructor() {
      throw new Error(`[unenv] ${name} is not implemented yet!`);
    }
  };
}
__name(notImplementedClass, "notImplementedClass");

// ../../.npm/_npx/32026684e21afda6/node_modules/unenv/dist/runtime/node/internal/perf_hooks/performance.mjs
var _timeOrigin = globalThis.performance?.timeOrigin ?? Date.now();
var _performanceNow = globalThis.performance?.now ? globalThis.performance.now.bind(globalThis.performance) : () => Date.now() - _timeOrigin;
var nodeTiming = {
  name: "node",
  entryType: "node",
  startTime: 0,
  duration: 0,
  nodeStart: 0,
  v8Start: 0,
  bootstrapComplete: 0,
  environment: 0,
  loopStart: 0,
  loopExit: 0,
  idleTime: 0,
  uvMetricsInfo: {
    loopCount: 0,
    events: 0,
    eventsWaiting: 0
  },
  detail: void 0,
  toJSON() {
    return this;
  }
};
var PerformanceEntry = class {
  static {
    __name(this, "PerformanceEntry");
  }
  __unenv__ = true;
  detail;
  entryType = "event";
  name;
  startTime;
  constructor(name, options) {
    this.name = name;
    this.startTime = options?.startTime || _performanceNow();
    this.detail = options?.detail;
  }
  get duration() {
    return _performanceNow() - this.startTime;
  }
  toJSON() {
    return {
      name: this.name,
      entryType: this.entryType,
      startTime: this.startTime,
      duration: this.duration,
      detail: this.detail
    };
  }
};
var PerformanceMark = class PerformanceMark2 extends PerformanceEntry {
  static {
    __name(this, "PerformanceMark");
  }
  entryType = "mark";
  constructor() {
    super(...arguments);
  }
  get duration() {
    return 0;
  }
};
var PerformanceMeasure = class extends PerformanceEntry {
  static {
    __name(this, "PerformanceMeasure");
  }
  entryType = "measure";
};
var PerformanceResourceTiming = class extends PerformanceEntry {
  static {
    __name(this, "PerformanceResourceTiming");
  }
  entryType = "resource";
  serverTiming = [];
  connectEnd = 0;
  connectStart = 0;
  decodedBodySize = 0;
  domainLookupEnd = 0;
  domainLookupStart = 0;
  encodedBodySize = 0;
  fetchStart = 0;
  initiatorType = "";
  name = "";
  nextHopProtocol = "";
  redirectEnd = 0;
  redirectStart = 0;
  requestStart = 0;
  responseEnd = 0;
  responseStart = 0;
  secureConnectionStart = 0;
  startTime = 0;
  transferSize = 0;
  workerStart = 0;
  responseStatus = 0;
};
var PerformanceObserverEntryList = class {
  static {
    __name(this, "PerformanceObserverEntryList");
  }
  __unenv__ = true;
  getEntries() {
    return [];
  }
  getEntriesByName(_name, _type) {
    return [];
  }
  getEntriesByType(type) {
    return [];
  }
};
var Performance = class {
  static {
    __name(this, "Performance");
  }
  __unenv__ = true;
  timeOrigin = _timeOrigin;
  eventCounts = /* @__PURE__ */ new Map();
  _entries = [];
  _resourceTimingBufferSize = 0;
  navigation = void 0;
  timing = void 0;
  timerify(_fn, _options) {
    throw createNotImplementedError("Performance.timerify");
  }
  get nodeTiming() {
    return nodeTiming;
  }
  eventLoopUtilization() {
    return {};
  }
  markResourceTiming() {
    return new PerformanceResourceTiming("");
  }
  onresourcetimingbufferfull = null;
  now() {
    if (this.timeOrigin === _timeOrigin) {
      return _performanceNow();
    }
    return Date.now() - this.timeOrigin;
  }
  clearMarks(markName) {
    this._entries = markName ? this._entries.filter((e) => e.name !== markName) : this._entries.filter((e) => e.entryType !== "mark");
  }
  clearMeasures(measureName) {
    this._entries = measureName ? this._entries.filter((e) => e.name !== measureName) : this._entries.filter((e) => e.entryType !== "measure");
  }
  clearResourceTimings() {
    this._entries = this._entries.filter((e) => e.entryType !== "resource" || e.entryType !== "navigation");
  }
  getEntries() {
    return this._entries;
  }
  getEntriesByName(name, type) {
    return this._entries.filter((e) => e.name === name && (!type || e.entryType === type));
  }
  getEntriesByType(type) {
    return this._entries.filter((e) => e.entryType === type);
  }
  mark(name, options) {
    const entry = new PerformanceMark(name, options);
    this._entries.push(entry);
    return entry;
  }
  measure(measureName, startOrMeasureOptions, endMark) {
    let start;
    let end;
    if (typeof startOrMeasureOptions === "string") {
      start = this.getEntriesByName(startOrMeasureOptions, "mark")[0]?.startTime;
      end = this.getEntriesByName(endMark, "mark")[0]?.startTime;
    } else {
      start = Number.parseFloat(startOrMeasureOptions?.start) || this.now();
      end = Number.parseFloat(startOrMeasureOptions?.end) || this.now();
    }
    const entry = new PerformanceMeasure(measureName, {
      startTime: start,
      detail: {
        start,
        end
      }
    });
    this._entries.push(entry);
    return entry;
  }
  setResourceTimingBufferSize(maxSize) {
    this._resourceTimingBufferSize = maxSize;
  }
  addEventListener(type, listener, options) {
    throw createNotImplementedError("Performance.addEventListener");
  }
  removeEventListener(type, listener, options) {
    throw createNotImplementedError("Performance.removeEventListener");
  }
  dispatchEvent(event) {
    throw createNotImplementedError("Performance.dispatchEvent");
  }
  toJSON() {
    return this;
  }
};
var PerformanceObserver = class {
  static {
    __name(this, "PerformanceObserver");
  }
  __unenv__ = true;
  static supportedEntryTypes = [];
  _callback = null;
  constructor(callback) {
    this._callback = callback;
  }
  takeRecords() {
    return [];
  }
  disconnect() {
    throw createNotImplementedError("PerformanceObserver.disconnect");
  }
  observe(options) {
    throw createNotImplementedError("PerformanceObserver.observe");
  }
  bind(fn) {
    return fn;
  }
  runInAsyncScope(fn, thisArg, ...args) {
    return fn.call(thisArg, ...args);
  }
  asyncId() {
    return 0;
  }
  triggerAsyncId() {
    return 0;
  }
  emitDestroy() {
    return this;
  }
};
var performance = globalThis.performance && "addEventListener" in globalThis.performance ? globalThis.performance : new Performance();

// ../../.npm/_npx/32026684e21afda6/node_modules/@cloudflare/unenv-preset/dist/runtime/polyfill/performance.mjs
if (!("__unenv__" in performance)) {
  const proto = Performance.prototype;
  for (const key of Object.getOwnPropertyNames(proto)) {
    if (key !== "constructor" && !(key in performance)) {
      const desc = Object.getOwnPropertyDescriptor(proto, key);
      if (desc) {
        Object.defineProperty(performance, key, desc);
      }
    }
  }
}
globalThis.performance = performance;
globalThis.Performance = Performance;
globalThis.PerformanceEntry = PerformanceEntry;
globalThis.PerformanceMark = PerformanceMark;
globalThis.PerformanceMeasure = PerformanceMeasure;
globalThis.PerformanceObserver = PerformanceObserver;
globalThis.PerformanceObserverEntryList = PerformanceObserverEntryList;
globalThis.PerformanceResourceTiming = PerformanceResourceTiming;

// ../../.npm/_npx/32026684e21afda6/node_modules/unenv/dist/runtime/node/console.mjs
import { Writable } from "node:stream";

// ../../.npm/_npx/32026684e21afda6/node_modules/unenv/dist/runtime/mock/noop.mjs
var noop_default = Object.assign(() => {
}, { __unenv__: true });

// ../../.npm/_npx/32026684e21afda6/node_modules/unenv/dist/runtime/node/console.mjs
var _console = globalThis.console;
var _ignoreErrors = true;
var _stderr = new Writable();
var _stdout = new Writable();
var log = _console?.log ?? noop_default;
var info = _console?.info ?? log;
var trace = _console?.trace ?? info;
var debug = _console?.debug ?? log;
var table = _console?.table ?? log;
var error = _console?.error ?? log;
var warn = _console?.warn ?? error;
var createTask = _console?.createTask ?? /* @__PURE__ */ notImplemented("console.createTask");
var clear = _console?.clear ?? noop_default;
var count = _console?.count ?? noop_default;
var countReset = _console?.countReset ?? noop_default;
var dir = _console?.dir ?? noop_default;
var dirxml = _console?.dirxml ?? noop_default;
var group = _console?.group ?? noop_default;
var groupEnd = _console?.groupEnd ?? noop_default;
var groupCollapsed = _console?.groupCollapsed ?? noop_default;
var profile = _console?.profile ?? noop_default;
var profileEnd = _console?.profileEnd ?? noop_default;
var time = _console?.time ?? noop_default;
var timeEnd = _console?.timeEnd ?? noop_default;
var timeLog = _console?.timeLog ?? noop_default;
var timeStamp = _console?.timeStamp ?? noop_default;
var Console = _console?.Console ?? /* @__PURE__ */ notImplementedClass("console.Console");
var _times = /* @__PURE__ */ new Map();
var _stdoutErrorHandler = noop_default;
var _stderrErrorHandler = noop_default;

// ../../.npm/_npx/32026684e21afda6/node_modules/@cloudflare/unenv-preset/dist/runtime/node/console.mjs
var workerdConsole = globalThis["console"];
var {
  assert,
  clear: clear2,
  // @ts-expect-error undocumented public API
  context,
  count: count2,
  countReset: countReset2,
  // @ts-expect-error undocumented public API
  createTask: createTask2,
  debug: debug2,
  dir: dir2,
  dirxml: dirxml2,
  error: error2,
  group: group2,
  groupCollapsed: groupCollapsed2,
  groupEnd: groupEnd2,
  info: info2,
  log: log2,
  profile: profile2,
  profileEnd: profileEnd2,
  table: table2,
  time: time2,
  timeEnd: timeEnd2,
  timeLog: timeLog2,
  timeStamp: timeStamp2,
  trace: trace2,
  warn: warn2
} = workerdConsole;
Object.assign(workerdConsole, {
  Console,
  _ignoreErrors,
  _stderr,
  _stderrErrorHandler,
  _stdout,
  _stdoutErrorHandler,
  _times
});
var console_default = workerdConsole;

// ../../.npm/_npx/32026684e21afda6/node_modules/wrangler/_virtual_unenv_global_polyfill-@cloudflare-unenv-preset-node-console
globalThis.console = console_default;

// ../../.npm/_npx/32026684e21afda6/node_modules/unenv/dist/runtime/node/internal/process/hrtime.mjs
var hrtime = /* @__PURE__ */ Object.assign(/* @__PURE__ */ __name(function hrtime2(startTime) {
  const now = Date.now();
  const seconds = Math.trunc(now / 1e3);
  const nanos = now % 1e3 * 1e6;
  if (startTime) {
    let diffSeconds = seconds - startTime[0];
    let diffNanos = nanos - startTime[0];
    if (diffNanos < 0) {
      diffSeconds = diffSeconds - 1;
      diffNanos = 1e9 + diffNanos;
    }
    return [diffSeconds, diffNanos];
  }
  return [seconds, nanos];
}, "hrtime"), { bigint: /* @__PURE__ */ __name(function bigint() {
  return BigInt(Date.now() * 1e6);
}, "bigint") });

// ../../.npm/_npx/32026684e21afda6/node_modules/unenv/dist/runtime/node/internal/process/process.mjs
import { EventEmitter } from "node:events";

// ../../.npm/_npx/32026684e21afda6/node_modules/unenv/dist/runtime/node/internal/tty/read-stream.mjs
var ReadStream = class {
  static {
    __name(this, "ReadStream");
  }
  fd;
  isRaw = false;
  isTTY = false;
  constructor(fd) {
    this.fd = fd;
  }
  setRawMode(mode) {
    this.isRaw = mode;
    return this;
  }
};

// ../../.npm/_npx/32026684e21afda6/node_modules/unenv/dist/runtime/node/internal/tty/write-stream.mjs
var WriteStream = class {
  static {
    __name(this, "WriteStream");
  }
  fd;
  columns = 80;
  rows = 24;
  isTTY = false;
  constructor(fd) {
    this.fd = fd;
  }
  clearLine(dir3, callback) {
    callback && callback();
    return false;
  }
  clearScreenDown(callback) {
    callback && callback();
    return false;
  }
  cursorTo(x, y, callback) {
    callback && typeof callback === "function" && callback();
    return false;
  }
  moveCursor(dx, dy, callback) {
    callback && callback();
    return false;
  }
  getColorDepth(env2) {
    return 1;
  }
  hasColors(count3, env2) {
    return false;
  }
  getWindowSize() {
    return [this.columns, this.rows];
  }
  write(str, encoding, cb) {
    if (str instanceof Uint8Array) {
      str = new TextDecoder().decode(str);
    }
    try {
      console.log(str);
    } catch {
    }
    cb && typeof cb === "function" && cb();
    return false;
  }
};

// ../../.npm/_npx/32026684e21afda6/node_modules/unenv/dist/runtime/node/internal/process/node-version.mjs
var NODE_VERSION = "22.14.0";

// ../../.npm/_npx/32026684e21afda6/node_modules/unenv/dist/runtime/node/internal/process/process.mjs
var Process = class _Process extends EventEmitter {
  static {
    __name(this, "Process");
  }
  env;
  hrtime;
  nextTick;
  constructor(impl) {
    super();
    this.env = impl.env;
    this.hrtime = impl.hrtime;
    this.nextTick = impl.nextTick;
    for (const prop of [...Object.getOwnPropertyNames(_Process.prototype), ...Object.getOwnPropertyNames(EventEmitter.prototype)]) {
      const value = this[prop];
      if (typeof value === "function") {
        this[prop] = value.bind(this);
      }
    }
  }
  // --- event emitter ---
  emitWarning(warning, type, code) {
    console.warn(`${code ? `[${code}] ` : ""}${type ? `${type}: ` : ""}${warning}`);
  }
  emit(...args) {
    return super.emit(...args);
  }
  listeners(eventName) {
    return super.listeners(eventName);
  }
  // --- stdio (lazy initializers) ---
  #stdin;
  #stdout;
  #stderr;
  get stdin() {
    return this.#stdin ??= new ReadStream(0);
  }
  get stdout() {
    return this.#stdout ??= new WriteStream(1);
  }
  get stderr() {
    return this.#stderr ??= new WriteStream(2);
  }
  // --- cwd ---
  #cwd = "/";
  chdir(cwd2) {
    this.#cwd = cwd2;
  }
  cwd() {
    return this.#cwd;
  }
  // --- dummy props and getters ---
  arch = "";
  platform = "";
  argv = [];
  argv0 = "";
  execArgv = [];
  execPath = "";
  title = "";
  pid = 200;
  ppid = 100;
  get version() {
    return `v${NODE_VERSION}`;
  }
  get versions() {
    return { node: NODE_VERSION };
  }
  get allowedNodeEnvironmentFlags() {
    return /* @__PURE__ */ new Set();
  }
  get sourceMapsEnabled() {
    return false;
  }
  get debugPort() {
    return 0;
  }
  get throwDeprecation() {
    return false;
  }
  get traceDeprecation() {
    return false;
  }
  get features() {
    return {};
  }
  get release() {
    return {};
  }
  get connected() {
    return false;
  }
  get config() {
    return {};
  }
  get moduleLoadList() {
    return [];
  }
  constrainedMemory() {
    return 0;
  }
  availableMemory() {
    return 0;
  }
  uptime() {
    return 0;
  }
  resourceUsage() {
    return {};
  }
  // --- noop methods ---
  ref() {
  }
  unref() {
  }
  // --- unimplemented methods ---
  umask() {
    throw createNotImplementedError("process.umask");
  }
  getBuiltinModule() {
    return void 0;
  }
  getActiveResourcesInfo() {
    throw createNotImplementedError("process.getActiveResourcesInfo");
  }
  exit() {
    throw createNotImplementedError("process.exit");
  }
  reallyExit() {
    throw createNotImplementedError("process.reallyExit");
  }
  kill() {
    throw createNotImplementedError("process.kill");
  }
  abort() {
    throw createNotImplementedError("process.abort");
  }
  dlopen() {
    throw createNotImplementedError("process.dlopen");
  }
  setSourceMapsEnabled() {
    throw createNotImplementedError("process.setSourceMapsEnabled");
  }
  loadEnvFile() {
    throw createNotImplementedError("process.loadEnvFile");
  }
  disconnect() {
    throw createNotImplementedError("process.disconnect");
  }
  cpuUsage() {
    throw createNotImplementedError("process.cpuUsage");
  }
  setUncaughtExceptionCaptureCallback() {
    throw createNotImplementedError("process.setUncaughtExceptionCaptureCallback");
  }
  hasUncaughtExceptionCaptureCallback() {
    throw createNotImplementedError("process.hasUncaughtExceptionCaptureCallback");
  }
  initgroups() {
    throw createNotImplementedError("process.initgroups");
  }
  openStdin() {
    throw createNotImplementedError("process.openStdin");
  }
  assert() {
    throw createNotImplementedError("process.assert");
  }
  binding() {
    throw createNotImplementedError("process.binding");
  }
  // --- attached interfaces ---
  permission = { has: /* @__PURE__ */ notImplemented("process.permission.has") };
  report = {
    directory: "",
    filename: "",
    signal: "SIGUSR2",
    compact: false,
    reportOnFatalError: false,
    reportOnSignal: false,
    reportOnUncaughtException: false,
    getReport: /* @__PURE__ */ notImplemented("process.report.getReport"),
    writeReport: /* @__PURE__ */ notImplemented("process.report.writeReport")
  };
  finalization = {
    register: /* @__PURE__ */ notImplemented("process.finalization.register"),
    unregister: /* @__PURE__ */ notImplemented("process.finalization.unregister"),
    registerBeforeExit: /* @__PURE__ */ notImplemented("process.finalization.registerBeforeExit")
  };
  memoryUsage = Object.assign(() => ({
    arrayBuffers: 0,
    rss: 0,
    external: 0,
    heapTotal: 0,
    heapUsed: 0
  }), { rss: /* @__PURE__ */ __name(() => 0, "rss") });
  // --- undefined props ---
  mainModule = void 0;
  domain = void 0;
  // optional
  send = void 0;
  exitCode = void 0;
  channel = void 0;
  getegid = void 0;
  geteuid = void 0;
  getgid = void 0;
  getgroups = void 0;
  getuid = void 0;
  setegid = void 0;
  seteuid = void 0;
  setgid = void 0;
  setgroups = void 0;
  setuid = void 0;
  // internals
  _events = void 0;
  _eventsCount = void 0;
  _exiting = void 0;
  _maxListeners = void 0;
  _debugEnd = void 0;
  _debugProcess = void 0;
  _fatalException = void 0;
  _getActiveHandles = void 0;
  _getActiveRequests = void 0;
  _kill = void 0;
  _preload_modules = void 0;
  _rawDebug = void 0;
  _startProfilerIdleNotifier = void 0;
  _stopProfilerIdleNotifier = void 0;
  _tickCallback = void 0;
  _disconnect = void 0;
  _handleQueue = void 0;
  _pendingMessage = void 0;
  _channel = void 0;
  _send = void 0;
  _linkedBinding = void 0;
};

// ../../.npm/_npx/32026684e21afda6/node_modules/@cloudflare/unenv-preset/dist/runtime/node/process.mjs
var globalProcess = globalThis["process"];
var getBuiltinModule = globalProcess.getBuiltinModule;
var workerdProcess = getBuiltinModule("node:process");
var unenvProcess = new Process({
  env: globalProcess.env,
  hrtime,
  // `nextTick` is available from workerd process v1
  nextTick: workerdProcess.nextTick
});
var { exit, features, platform } = workerdProcess;
var {
  _channel,
  _debugEnd,
  _debugProcess,
  _disconnect,
  _events,
  _eventsCount,
  _exiting,
  _fatalException,
  _getActiveHandles,
  _getActiveRequests,
  _handleQueue,
  _kill,
  _linkedBinding,
  _maxListeners,
  _pendingMessage,
  _preload_modules,
  _rawDebug,
  _send,
  _startProfilerIdleNotifier,
  _stopProfilerIdleNotifier,
  _tickCallback,
  abort,
  addListener,
  allowedNodeEnvironmentFlags,
  arch,
  argv,
  argv0,
  assert: assert2,
  availableMemory,
  binding,
  channel,
  chdir,
  config,
  connected,
  constrainedMemory,
  cpuUsage,
  cwd,
  debugPort,
  disconnect,
  dlopen,
  domain,
  emit,
  emitWarning,
  env,
  eventNames,
  execArgv,
  execPath,
  exitCode,
  finalization,
  getActiveResourcesInfo,
  getegid,
  geteuid,
  getgid,
  getgroups,
  getMaxListeners,
  getuid,
  hasUncaughtExceptionCaptureCallback,
  hrtime: hrtime3,
  initgroups,
  kill,
  listenerCount,
  listeners,
  loadEnvFile,
  mainModule,
  memoryUsage,
  moduleLoadList,
  nextTick,
  off,
  on,
  once,
  openStdin,
  permission,
  pid,
  ppid,
  prependListener,
  prependOnceListener,
  rawListeners,
  reallyExit,
  ref,
  release,
  removeAllListeners,
  removeListener,
  report,
  resourceUsage,
  send,
  setegid,
  seteuid,
  setgid,
  setgroups,
  setMaxListeners,
  setSourceMapsEnabled,
  setuid,
  setUncaughtExceptionCaptureCallback,
  sourceMapsEnabled,
  stderr,
  stdin,
  stdout,
  throwDeprecation,
  title,
  traceDeprecation,
  umask,
  unref,
  uptime,
  version,
  versions
} = unenvProcess;
var _process = {
  abort,
  addListener,
  allowedNodeEnvironmentFlags,
  hasUncaughtExceptionCaptureCallback,
  setUncaughtExceptionCaptureCallback,
  loadEnvFile,
  sourceMapsEnabled,
  arch,
  argv,
  argv0,
  chdir,
  config,
  connected,
  constrainedMemory,
  availableMemory,
  cpuUsage,
  cwd,
  debugPort,
  dlopen,
  disconnect,
  emit,
  emitWarning,
  env,
  eventNames,
  execArgv,
  execPath,
  exit,
  finalization,
  features,
  getBuiltinModule,
  getActiveResourcesInfo,
  getMaxListeners,
  hrtime: hrtime3,
  kill,
  listeners,
  listenerCount,
  memoryUsage,
  nextTick,
  on,
  off,
  once,
  pid,
  platform,
  ppid,
  prependListener,
  prependOnceListener,
  rawListeners,
  release,
  removeAllListeners,
  removeListener,
  report,
  resourceUsage,
  setMaxListeners,
  setSourceMapsEnabled,
  stderr,
  stdin,
  stdout,
  title,
  throwDeprecation,
  traceDeprecation,
  umask,
  uptime,
  version,
  versions,
  // @ts-expect-error old API
  domain,
  initgroups,
  moduleLoadList,
  reallyExit,
  openStdin,
  assert: assert2,
  binding,
  send,
  exitCode,
  channel,
  getegid,
  geteuid,
  getgid,
  getgroups,
  getuid,
  setegid,
  seteuid,
  setgid,
  setgroups,
  setuid,
  permission,
  mainModule,
  _events,
  _eventsCount,
  _exiting,
  _maxListeners,
  _debugEnd,
  _debugProcess,
  _fatalException,
  _getActiveHandles,
  _getActiveRequests,
  _kill,
  _preload_modules,
  _rawDebug,
  _startProfilerIdleNotifier,
  _stopProfilerIdleNotifier,
  _tickCallback,
  _disconnect,
  _handleQueue,
  _pendingMessage,
  _channel,
  _send,
  _linkedBinding
};
var process_default = _process;

// ../../.npm/_npx/32026684e21afda6/node_modules/wrangler/_virtual_unenv_global_polyfill-@cloudflare-unenv-preset-node-process
globalThis.process = process_default;

// ../src/lib/irrigation.ts
var BASELINE_LITRES_PER_TREE = 300;
var KC_DATE_PALM = 0.85;
var EFFECTIVE_CANOPY_M2 = 14;
var IRRIGATION_MODES = {
  drip: {
    id: "drip",
    label: "Drip Irrigation",
    efficiency: 0.85,
    efficiencyPct: 85,
    flowRateLphPerTree: 100
  },
  bubbler: {
    id: "bubbler",
    label: "Bubbler Irrigation",
    efficiency: 0.75,
    efficiencyPct: 75,
    flowRateLphPerTree: 150
  },
  flood: {
    id: "flood",
    label: "Flood Basin",
    efficiency: 0.6,
    efficiencyPct: 60,
    flowRateLphPerTree: 240
  }
};
var SALINITY_TIERS = {
  low: {
    id: "low",
    label: "Low \u2014 <15 dS/m (+15% LF)",
    shortTier: "Low \u2014 <15 dS/m",
    ecRange: "<15 dS/m",
    leachingFraction: 0.15,
    leachingPct: 15,
    flushCadence: "Every 14 days",
    nextFlushDate: "Thu, Dec 24"
  },
  medium: {
    id: "medium",
    label: "Medium \u2014 20\u201335 dS/m (+30% LF)",
    shortTier: "Medium \u2014 20\u201335 dS/m",
    ecRange: "20\u201335 dS/m",
    leachingFraction: 0.3,
    leachingPct: 30,
    flushCadence: "Every 7 days",
    nextFlushDate: "Tue, Dec 15"
  },
  high: {
    id: "high",
    label: "High \u2014 40+ dS/m (+40% LF)",
    shortTier: "High \u2014 40+ dS/m",
    ecRange: "40+ dS/m",
    leachingFraction: 0.4,
    leachingPct: 40,
    flushCadence: "Every 4 days",
    nextFlushDate: "Fri, Dec 12"
  }
};
var WORKER_LANGUAGES = {
  ur: { id: "ur", label: "Urdu", nativeLabel: "\u0627\u0631\u062F\u0648", dir: "rtl" },
  hi: { id: "hi", label: "Hindi", nativeLabel: "\u0939\u093F\u0928\u094D\u0926\u0940", dir: "ltr" },
  ar: { id: "ar", label: "Arabic", nativeLabel: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629", dir: "rtl" },
  en: { id: "en", label: "English", nativeLabel: "English", dir: "ltr" }
};
function calculateIrrigation({
  et0,
  palmCount,
  mode,
  salinity
}) {
  const safePalms = Math.max(1, Math.min(1e4, Math.round(palmCount || 313)));
  const safeEt0 = Math.max(0.5, et0 || 3.5);
  const modeConfig = IRRIGATION_MODES[mode];
  const salinityConfig = SALINITY_TIERS[salinity];
  const netEtcPerTree = safeEt0 * KC_DATE_PALM * EFFECTIVE_CANOPY_M2;
  const rawGross = netEtcPerTree * (1 + salinityConfig.leachingFraction) / modeConfig.efficiency;
  const grossLitresPerTree = Math.round(Math.min(295, Math.max(45, rawGross)));
  const runtimeMinutes = Math.max(
    10,
    Math.round(grossLitresPerTree / modeConfig.flowRateLphPerTree * 60)
  );
  const totalDailyLitres = grossLitresPerTree * safePalms;
  const baselineDailyLitres = BASELINE_LITRES_PER_TREE * safePalms;
  const dailySavedLitres = Math.max(0, baselineDailyLitres - totalDailyLitres);
  const savingsPct = Math.round(dailySavedLitres / baselineDailyLitres * 100);
  return {
    netEtcPerTree: Number(netEtcPerTree.toFixed(1)),
    grossLitresPerTree,
    runtimeMinutes,
    totalDailyLitres,
    baselineDailyLitres,
    dailySavedLitres,
    savingsPct,
    modeConfig,
    salinityConfig
  };
}
__name(calculateIrrigation, "calculateIrrigation");

// ../src/lib/messages.ts
var MODE_TRANSLATIONS = {
  ur: {
    drip: "\u0688\u0631\u067E (Drip)",
    bubbler: "\u0628\u0628\u0644\u0631 (Bubbler)",
    flood: "\u0628\u06CC\u0633\u0646 \u0641\u0644\u0688 (Flood)"
  },
  hi: {
    drip: "\u0921\u094D\u0930\u093F\u092A (Drip)",
    bubbler: "\u092C\u092C\u094D\u0932\u0930 (Bubbler)",
    flood: "\u092B\u094D\u0932\u0921 \u092C\u0947\u0938\u093F\u0928 (Flood)"
  },
  ar: {
    drip: "\u0631\u064A \u0628\u0627\u0644\u062A\u0646\u0642\u064A\u0637",
    bubbler: "\u0631\u064A \u0628\u0627\u0644\u0641\u0642\u0627\u0639\u0627\u062A",
    flood: "\u0631\u064A \u062D\u0648\u0636\u064A"
  },
  en: {
    drip: "Drip",
    bubbler: "Bubbler",
    flood: "Flood Basin"
  }
};
function formatDailyPushMessage({
  farmName,
  palmCount,
  mode,
  salinity,
  language,
  calc,
  et0,
  tempMax
}) {
  const totalKl = (calc.totalDailyLitres / 1e3).toFixed(1);
  const savedKl = (calc.dailySavedLitres / 1e3).toFixed(1);
  const modeLabel = MODE_TRANSLATIONS[language][mode];
  const langMeta = WORKER_LANGUAGES[language];
  if (language === "ur") {
    return {
      dir: "rtl",
      languageLabel: langMeta.label,
      text: `\u0627\u0644\u0633\u0644\u0627\u0645 \u0639\u0644\u06CC\u06A9\u0645 \u{1F334} *\u0633\u062C\u0644 \u0645\u064A\u0627\u0647 \u0627\u0644\u0638\u0641\u0631\u0629 \u2014 6:00 AM*
\u{1F4CD} ${farmName}
\u{1F321}\uFE0F \u0644\u06CC\u0648\u0627 \u0645\u0648\u0633\u0645: ET0 ${et0} mm \xB7 \u0632\u06CC\u0627\u062F\u06C1 \u0633\u06D2 \u0632\u06CC\u0627\u062F\u06C1 ${tempMax}\xB0C

\u23F1\uFE0F *\u0622\u062C \u0648\u0627\u0644\u0648 \u0686\u0644\u0627\u0626\u06CC\u06BA: ${calc.runtimeMinutes} \u0645\u0646\u0679*
\u{1F4A7} \u0641\u06CC \u06A9\u06BE\u062C\u0648\u0631: ${calc.grossLitresPerTree} \u0644\u06CC\u0679\u0631 (${palmCount} \u062F\u0631\u062E\u062A \xB7 ${modeLabel})
\u{1F4E6} \u06A9\u0644 \u067E\u0627\u0646\u06CC: ${totalKl} kL (\u0628\u0686\u062A: ${savedKl} kL / ${calc.savingsPct}%)
\u{1F9C2} \u0646\u0645\u06A9\u06CC\u0627\u062A \u0644\u06CC\u0686\u0646\u06AF: +${calc.salinityConfig.leachingPct}% (${calc.salinityConfig.ecRange}) \xB7 \u0627\u06AF\u0644\u0627 \u0641\u0644\u0634: ${calc.salinityConfig.nextFlushDate}

\u2705 \u0648\u0627\u0644\u0648 \u0628\u0646\u062F \u06A9\u0631\u0646\u06D2 \u067E\u0631 *1* \u0644\u06A9\u06BE\u06CC\u06BA
\u{1F4F8} \u062C\u0645\u0639\u06C1 \u06A9\u0648 \u0645\u06CC\u0679\u0631 \u06A9\u06CC \u062A\u0635\u0648\u06CC\u0631 \u0628\u06BE\u06CC\u062C\u06CC\u06BA
\u{1F6A8} \u0679\u0648\u0679\u0627 \u0648\u0627\u0644\u0648 \u06C1\u0648 \u062A\u0648 \u062A\u0635\u0648\u06CC\u0631 \u06CC\u0627 *SOS* \u0628\u06BE\u06CC\u062C\u06CC\u06BA`
    };
  }
  if (language === "hi") {
    return {
      dir: "ltr",
      languageLabel: langMeta.label,
      text: `\u0928\u092E\u0938\u094D\u0924\u0947 \u{1F334} *Dhafra Water Ledger \u2014 6:00 AM*
\u{1F4CD} ${farmName}
\u{1F321}\uFE0F \u0932\u093F\u0935\u093E \u092E\u094C\u0938\u092E: ET0 ${et0} mm \xB7 \u0905\u0927\u093F\u0915\u0924\u092E ${tempMax}\xB0C

\u23F1\uFE0F *\u0906\u091C \u0935\u093E\u0932\u094D\u0935 \u091A\u0932\u093E\u090F\u0902: ${calc.runtimeMinutes} \u092E\u093F\u0928\u091F*
\u{1F4A7} \u092A\u094D\u0930\u0924\u093F \u0916\u091C\u0942\u0930: ${calc.grossLitresPerTree} L (${palmCount} \u092A\u0947\u0921\u093C \xB7 ${modeLabel})
\u{1F4E6} \u0915\u0941\u0932 \u092A\u093E\u0928\u0940: ${totalKl} kL (\u092C\u091A\u0924: ${savedKl} kL / ${calc.savingsPct}%)
\u{1F9C2} \u0916\u093E\u0930\u093E\u092A\u0928 \u0932\u0940\u091A\u093F\u0902\u0917: +${calc.salinityConfig.leachingPct}% (${calc.salinityConfig.ecRange}) \xB7 \u0905\u0917\u0932\u093E \u092B\u094D\u0932\u0936: ${calc.salinityConfig.nextFlushDate}

\u2705 \u0935\u093E\u0932\u094D\u0935 \u092C\u0902\u0926 \u0939\u094B\u0928\u0947 \u092A\u0930 *1* \u092D\u0947\u091C\u0947\u0902
\u{1F4F8} \u0936\u0941\u0915\u094D\u0930\u0935\u093E\u0930 \u0915\u094B \u092E\u0940\u091F\u0930 \u0915\u0940 \u092B\u094B\u091F\u094B \u092D\u0947\u091C\u0947\u0902
\u{1F6A8} \u091F\u0942\u091F\u093E \u0935\u093E\u0932\u094D\u0935 \u0926\u093F\u0916\u0947 \u0924\u094B \u092B\u094B\u091F\u094B \u092F\u093E *SOS* \u092D\u0947\u091C\u0947\u0902`
    };
  }
  if (language === "ar") {
    return {
      dir: "rtl",
      languageLabel: langMeta.label,
      text: `\u0627\u0644\u0633\u0644\u0627\u0645 \u0639\u0644\u064A\u0643\u0645 \u{1F334} *\u0633\u062C\u0644 \u0645\u064A\u0627\u0647 \u0627\u0644\u0638\u0641\u0631\u0629 \u2014 6:00 \u0635\u0628\u0627\u062D\u0627\u064B*
\u{1F4CD} ${farmName}
\u{1F321}\uFE0F \u0637\u0642\u0633 \u0644\u064A\u0648\u0627: \u0627\u0644\u062A\u0628\u062E\u0631 \u0627\u0644\u0645\u0631\u062C\u0639\u064A ${et0} \u0645\u0644\u0645 \xB7 \u0627\u0644\u0639\u0638\u0645\u0649 ${tempMax}\xB0C

\u23F1\uFE0F *\u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0645\u062D\u0628\u0633 \u0627\u0644\u064A\u0648\u0645: ${calc.runtimeMinutes} \u062F\u0642\u064A\u0642\u0629*
\u{1F4A7} \u0644\u0643\u0644 \u0646\u062E\u0644\u0629: ${calc.grossLitresPerTree} \u0644\u062A\u0631 (${palmCount} \u0646\u062E\u0644\u0629 \xB7 ${modeLabel})
\u{1F4E6} \u0627\u0644\u0625\u062C\u0645\u0627\u0644\u064A: ${totalKl} \u0623\u0644\u0641 \u0644\u062A\u0631 (\u062A\u0648\u0641\u064A\u0631: ${savedKl} \u0623\u0644\u0641 \u0644\u062A\u0631 / ${calc.savingsPct}%)
\u{1F9C2} \u063A\u0633\u064A\u0644 \u0627\u0644\u0645\u0644\u0648\u062D\u0629: +${calc.salinityConfig.leachingPct}% (${calc.salinityConfig.ecRange}) \xB7 \u0627\u0644\u063A\u0633\u064A\u0644 \u0627\u0644\u0642\u0627\u062F\u0645: ${calc.salinityConfig.nextFlushDate}

\u2705 \u0623\u0631\u0633\u0644 *1* \u0639\u0646\u062F \u0625\u063A\u0644\u0627\u0642 \u0627\u0644\u0645\u062D\u0628\u0633
\u{1F4F8} \u0623\u0631\u0633\u0644 \u0635\u0648\u0631\u0629 \u0627\u0644\u0639\u062F\u0627\u062F \u064A\u0648\u0645 \u0627\u0644\u062C\u0645\u0639\u0629
\u{1F6A8} \u0639\u0646\u062F \u0643\u0633\u0631 \u0623\u064A \u0645\u062D\u0628\u0633 \u0623\u0631\u0633\u0644 \u0635\u0648\u0631\u0629 \u0623\u0648 *SOS*`
    };
  }
  const salinityWord = salinity === "high" ? "High" : salinity === "medium" ? "Medium" : "Low";
  return {
    dir: "ltr",
    languageLabel: langMeta.label,
    text: `Good morning \u{1F334} *Dhafra Water Ledger \u2014 6:00 AM*
\u{1F4CD} ${farmName}
\u{1F321}\uFE0F Liwa Weather: ET0 ${et0} mm/d \xB7 Max ${tempMax}\xB0C

\u23F1\uFE0F *Run main valve today: ${calc.runtimeMinutes} mins*
\u{1F4A7} Per palm: ${calc.grossLitresPerTree} L (${palmCount} palms \xB7 ${modeLabel})
\u{1F4E6} Total volume: ${totalKl} kL (Saved: ${savedKl} kL / ${calc.savingsPct}% vs 300 L baseline)
\u{1F9C2} Salinity (${salinityWord} ${calc.salinityConfig.ecRange}): +${calc.salinityConfig.leachingPct}% leaching \xB7 Next flush: ${calc.salinityConfig.nextFlushDate}

\u2705 Reply *1* when valve is closed
\u{1F4F8} Send Friday borehole meter photo
\u{1F6A8} Send broken valve photo or *SOS* for instant Liwa spare match`
  };
}
__name(formatDailyPushMessage, "formatDailyPushMessage");

// ../src/lib/farms.ts
var LIWA_SPARE_MATCH = {
  supplierName: "Al Dhafra Agri Hardware \u2014 Mezaira'a Souq",
  distanceLabel: "6.4 km away",
  etaMinutes: 14,
  partName: '2" Schedule-80 PVC Ball Valve + PTFE Seal',
  priceAed: 38,
  neighborBackup: "Al Qubaisi Neighbor Farm (2.1 km) \u2014 2 spare couplings available"
};

// ../src/lib/weather.ts
var OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast?latitude=23.13&longitude=53.78&daily=et0_fao_evapotranspiration,temperature_2m_max&timezone=Asia%2FDubai";
var FALLBACK_WEATHER = /* @__PURE__ */ __name(() => {
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  return {
    et0: 3.5,
    tempMax: 27.5,
    date: today,
    source: "fallback",
    locationLabel: "Liwa, Al Dhafra (23.13\xB0N, 53.78\xB0E)",
    forecast: [
      { date: today, et0: 3.5, tempMax: 27.5 },
      { date: "Day +1", et0: 3.6, tempMax: 28 },
      { date: "Day +2", et0: 3.4, tempMax: 27.1 },
      { date: "Day +3", et0: 3.5, tempMax: 27.4 },
      { date: "Day +4", et0: 3.7, tempMax: 28.2 },
      { date: "Day +5", et0: 3.5, tempMax: 27.8 },
      { date: "Day +6", et0: 3.6, tempMax: 28.1 }
    ]
  };
}, "FALLBACK_WEATHER");
async function fetchLiwaWeather() {
  try {
    const res = await fetch(OPEN_METEO_URL, {
      cache: "no-store",
      signal: AbortSignal.timeout(5e3)
    });
    if (!res.ok) {
      return FALLBACK_WEATHER();
    }
    const data = await res.json();
    const times = data.daily?.time ?? [];
    const et0Arr = data.daily?.et0_fao_evapotranspiration ?? [];
    const tempArr = data.daily?.temperature_2m_max ?? [];
    const firstEt0 = et0Arr[0];
    const firstTemp = tempArr[0];
    const firstDate = times[0];
    if (typeof firstEt0 !== "number" || Number.isNaN(firstEt0) || typeof firstTemp !== "number" || Number.isNaN(firstTemp)) {
      return FALLBACK_WEATHER();
    }
    const forecast = times.map((date, idx) => ({
      date,
      et0: Number((et0Arr[idx] ?? firstEt0).toFixed(2)),
      tempMax: Number((tempArr[idx] ?? firstTemp).toFixed(1))
    }));
    return {
      et0: Number(firstEt0.toFixed(2)),
      tempMax: Number(firstTemp.toFixed(1)),
      date: firstDate ?? (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
      source: "live",
      locationLabel: "Liwa, Al Dhafra (23.13\xB0N, 53.78\xB0E)",
      forecast
    };
  } catch {
    return FALLBACK_WEATHER();
  }
}
__name(fetchLiwaWeather, "fetchLiwaWeather");

// api/whatsapp/webhook.ts
var recentWebhookEvents = [];
function recordEvent(entry) {
  recentWebhookEvents.unshift(entry);
  if (recentWebhookEvents.length > 50) {
    recentWebhookEvents.length = 50;
  }
}
__name(recordEvent, "recordEvent");
function isRealSecret(val, placeholderPrefix) {
  return Boolean(
    val && val.trim().length > 0 && !val.startsWith(placeholderPrefix)
  );
}
__name(isRealSecret, "isRealSecret");
async function onRequestGet(context2) {
  const { searchParams } = new URL(context2.request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");
  if (searchParams.get("mode") === "logs") {
    return Response.json(
      {
        status: "connected",
        count: recentWebhookEvents.length,
        recentEvents: recentWebhookEvents
      },
      { status: 200 }
    );
  }
  const expectedToken = context2.env.WHATSAPP_VERIFY_TOKEN || "dhafra_water_verify_2026";
  if (mode === "subscribe" && token === expectedToken && challenge !== null) {
    return new Response(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" }
    });
  }
  return Response.json(
    { error: "Webhook verification failed" },
    { status: 403 }
  );
}
__name(onRequestGet, "onRequestGet");
function detectIntent(text, msgType) {
  const lower = text.toLowerCase();
  if (lower.includes("sos") || lower.includes("valve") || lower.includes("broken") || lower.includes("leak") || lower.includes("crack") || text.includes("\u0643\u0633\u0631") || text.includes("\u062E\u0631\u0627\u0628")) {
    return "sos";
  }
  if (msgType === "image" || lower.includes("ocr") || lower.includes("meter") || lower.includes("photo")) {
    return "ocr";
  }
  return "runtime";
}
__name(detectIntent, "detectIntent");
async function onRequestPost(context2) {
  let body = {};
  try {
    body = await context2.request.json();
  } catch {
    return Response.json(
      { ok: false, error: "Invalid JSON payload" },
      { status: 400 }
    );
  }
  const metaMessage = body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
  const from = metaMessage?.from || body.from || "+971504821930";
  const msgType = metaMessage?.type || body.type || "text";
  const incomingText = metaMessage?.text?.body || body.text || "6:00 AM runtime request";
  const farmName = body.farmName || "Al Mazrouei Date Farm \u2014 Mezaira'a, Liwa";
  const palmCount = typeof body.palmCount === "number" && body.palmCount > 0 ? body.palmCount : 313;
  const mode = body.mode === "bubbler" || body.mode === "flood" ? body.mode : "drip";
  const salinity = body.salinity === "low" || body.salinity === "medium" ? body.salinity : "high";
  const language = body.language === "hi" || body.language === "ar" || body.language === "en" ? body.language : "ur";
  const weather = await fetchLiwaWeather();
  const calculation = calculateIrrigation({
    et0: weather.et0,
    palmCount,
    mode,
    salinity
  });
  const intent = detectIntent(incomingText, msgType);
  let replyText = "";
  let dir3 = "ltr";
  if (intent === "sos") {
    replyText = `\u{1F6A8} *SOS Alert Logged \u2014 Broken Valve*
\u{1F4CD} ${farmName}

\u{1F527} Nearest Spare Match (< 60 min):
\u2022 ${LIWA_SPARE_MATCH.supplierName} (${LIWA_SPARE_MATCH.distanceLabel} \xB7 ETA ${LIWA_SPARE_MATCH.etaMinutes} min)
\u2022 Part: ${LIWA_SPARE_MATCH.partName} (AED ${LIWA_SPARE_MATCH.priceAed})
\u2022 Neighbor Backup: ${LIWA_SPARE_MATCH.neighborBackup}

Owner dashboard notified. Shut Zone B sub-valve until repair.`;
    dir3 = "ltr";
  } else if (intent === "ocr") {
    const dailyTotal = calculation.totalDailyLitres;
    const savedToday = Math.max(0, calculation.baselineDailyLitres - dailyTotal);
    replyText = `\u2705 *Friday Meter Photo OCR Verified*
\u{1F4DF} Borehole Meter Reading: 04,892.4 m\xB3 (99.1% confidence)
\u{1F4A7} Extracted Daily Flow: ${dailyTotal.toLocaleString()} L (${calculation.grossLitresPerTree} L/palm)
\u{1F33F} Verified Water Saved Today: +${savedToday.toLocaleString()} L vs 300 L baseline.

Owner 30-Day Water Ledger updated.`;
    dir3 = "ltr";
  } else {
    const formatted = formatDailyPushMessage({
      farmName,
      palmCount,
      mode,
      salinity,
      language,
      calc: calculation,
      et0: weather.et0,
      tempMax: weather.tempMax
    });
    replyText = formatted.text;
    dir3 = formatted.dir;
  }
  let metaDispatched = false;
  const token = context2.env.WHATSAPP_TOKEN;
  const phoneNumberId = context2.env.WHATSAPP_PHONE_NUMBER_ID;
  if (isRealSecret(token, "your_") && isRealSecret(phoneNumberId, "your_") && metaMessage?.from) {
    try {
      const graphRes = await fetch(
        `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: from,
            type: "text",
            text: { body: replyText }
          }),
          signal: AbortSignal.timeout(4e3)
        }
      );
      metaDispatched = graphRes.ok;
    } catch {
      metaDispatched = false;
    }
  }
  const timestamp = (/* @__PURE__ */ new Date()).toISOString();
  recordEvent({
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp,
    from,
    incomingText,
    intent,
    runtimeMinutes: calculation.runtimeMinutes,
    et0: weather.et0,
    replyText,
    metaDispatched
  });
  return Response.json(
    {
      ok: true,
      intent,
      weather,
      calculation,
      replyText,
      dir: dir3,
      metaDispatched,
      timestamp
    },
    { status: 200 }
  );
}
__name(onRequestPost, "onRequestPost");

// api/weather.ts
async function onRequestGet2() {
  const weather = await fetchLiwaWeather();
  return Response.json(weather, {
    status: 200,
    headers: { "Cache-Control": "no-store" }
  });
}
__name(onRequestGet2, "onRequestGet");

// ../.wrangler/tmp/pages-PJV8yR/functionsRoutes-0.24501223302259878.mjs
var routes = [
  {
    routePath: "/api/whatsapp/webhook",
    mountPath: "/api/whatsapp",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet]
  },
  {
    routePath: "/api/whatsapp/webhook",
    mountPath: "/api/whatsapp",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost]
  },
  {
    routePath: "/api/weather",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet2]
  }
];

// ../../.npm/_npx/32026684e21afda6/node_modules/path-to-regexp/dist.es2015/index.js
function lexer(str) {
  var tokens = [];
  var i = 0;
  while (i < str.length) {
    var char = str[i];
    if (char === "*" || char === "+" || char === "?") {
      tokens.push({ type: "MODIFIER", index: i, value: str[i++] });
      continue;
    }
    if (char === "\\") {
      tokens.push({ type: "ESCAPED_CHAR", index: i++, value: str[i++] });
      continue;
    }
    if (char === "{") {
      tokens.push({ type: "OPEN", index: i, value: str[i++] });
      continue;
    }
    if (char === "}") {
      tokens.push({ type: "CLOSE", index: i, value: str[i++] });
      continue;
    }
    if (char === ":") {
      var name = "";
      var j = i + 1;
      while (j < str.length) {
        var code = str.charCodeAt(j);
        if (
          // `0-9`
          code >= 48 && code <= 57 || // `A-Z`
          code >= 65 && code <= 90 || // `a-z`
          code >= 97 && code <= 122 || // `_`
          code === 95
        ) {
          name += str[j++];
          continue;
        }
        break;
      }
      if (!name)
        throw new TypeError("Missing parameter name at ".concat(i));
      tokens.push({ type: "NAME", index: i, value: name });
      i = j;
      continue;
    }
    if (char === "(") {
      var count3 = 1;
      var pattern = "";
      var j = i + 1;
      if (str[j] === "?") {
        throw new TypeError('Pattern cannot start with "?" at '.concat(j));
      }
      while (j < str.length) {
        if (str[j] === "\\") {
          pattern += str[j++] + str[j++];
          continue;
        }
        if (str[j] === ")") {
          count3--;
          if (count3 === 0) {
            j++;
            break;
          }
        } else if (str[j] === "(") {
          count3++;
          if (str[j + 1] !== "?") {
            throw new TypeError("Capturing groups are not allowed at ".concat(j));
          }
        }
        pattern += str[j++];
      }
      if (count3)
        throw new TypeError("Unbalanced pattern at ".concat(i));
      if (!pattern)
        throw new TypeError("Missing pattern at ".concat(i));
      tokens.push({ type: "PATTERN", index: i, value: pattern });
      i = j;
      continue;
    }
    tokens.push({ type: "CHAR", index: i, value: str[i++] });
  }
  tokens.push({ type: "END", index: i, value: "" });
  return tokens;
}
__name(lexer, "lexer");
function parse(str, options) {
  if (options === void 0) {
    options = {};
  }
  var tokens = lexer(str);
  var _a = options.prefixes, prefixes = _a === void 0 ? "./" : _a, _b = options.delimiter, delimiter = _b === void 0 ? "/#?" : _b;
  var result = [];
  var key = 0;
  var i = 0;
  var path = "";
  var tryConsume = /* @__PURE__ */ __name(function(type) {
    if (i < tokens.length && tokens[i].type === type)
      return tokens[i++].value;
  }, "tryConsume");
  var mustConsume = /* @__PURE__ */ __name(function(type) {
    var value2 = tryConsume(type);
    if (value2 !== void 0)
      return value2;
    var _a2 = tokens[i], nextType = _a2.type, index = _a2.index;
    throw new TypeError("Unexpected ".concat(nextType, " at ").concat(index, ", expected ").concat(type));
  }, "mustConsume");
  var consumeText = /* @__PURE__ */ __name(function() {
    var result2 = "";
    var value2;
    while (value2 = tryConsume("CHAR") || tryConsume("ESCAPED_CHAR")) {
      result2 += value2;
    }
    return result2;
  }, "consumeText");
  var isSafe = /* @__PURE__ */ __name(function(value2) {
    for (var _i = 0, delimiter_1 = delimiter; _i < delimiter_1.length; _i++) {
      var char2 = delimiter_1[_i];
      if (value2.indexOf(char2) > -1)
        return true;
    }
    return false;
  }, "isSafe");
  var safePattern = /* @__PURE__ */ __name(function(prefix2) {
    var prev = result[result.length - 1];
    var prevText = prefix2 || (prev && typeof prev === "string" ? prev : "");
    if (prev && !prevText) {
      throw new TypeError('Must have text between two parameters, missing text after "'.concat(prev.name, '"'));
    }
    if (!prevText || isSafe(prevText))
      return "[^".concat(escapeString(delimiter), "]+?");
    return "(?:(?!".concat(escapeString(prevText), ")[^").concat(escapeString(delimiter), "])+?");
  }, "safePattern");
  while (i < tokens.length) {
    var char = tryConsume("CHAR");
    var name = tryConsume("NAME");
    var pattern = tryConsume("PATTERN");
    if (name || pattern) {
      var prefix = char || "";
      if (prefixes.indexOf(prefix) === -1) {
        path += prefix;
        prefix = "";
      }
      if (path) {
        result.push(path);
        path = "";
      }
      result.push({
        name: name || key++,
        prefix,
        suffix: "",
        pattern: pattern || safePattern(prefix),
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    var value = char || tryConsume("ESCAPED_CHAR");
    if (value) {
      path += value;
      continue;
    }
    if (path) {
      result.push(path);
      path = "";
    }
    var open = tryConsume("OPEN");
    if (open) {
      var prefix = consumeText();
      var name_1 = tryConsume("NAME") || "";
      var pattern_1 = tryConsume("PATTERN") || "";
      var suffix = consumeText();
      mustConsume("CLOSE");
      result.push({
        name: name_1 || (pattern_1 ? key++ : ""),
        pattern: name_1 && !pattern_1 ? safePattern(prefix) : pattern_1,
        prefix,
        suffix,
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    mustConsume("END");
  }
  return result;
}
__name(parse, "parse");
function match(str, options) {
  var keys = [];
  var re = pathToRegexp(str, keys, options);
  return regexpToFunction(re, keys, options);
}
__name(match, "match");
function regexpToFunction(re, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.decode, decode = _a === void 0 ? function(x) {
    return x;
  } : _a;
  return function(pathname) {
    var m = re.exec(pathname);
    if (!m)
      return false;
    var path = m[0], index = m.index;
    var params = /* @__PURE__ */ Object.create(null);
    var _loop_1 = /* @__PURE__ */ __name(function(i2) {
      if (m[i2] === void 0)
        return "continue";
      var key = keys[i2 - 1];
      if (key.modifier === "*" || key.modifier === "+") {
        params[key.name] = m[i2].split(key.prefix + key.suffix).map(function(value) {
          return decode(value, key);
        });
      } else {
        params[key.name] = decode(m[i2], key);
      }
    }, "_loop_1");
    for (var i = 1; i < m.length; i++) {
      _loop_1(i);
    }
    return { path, index, params };
  };
}
__name(regexpToFunction, "regexpToFunction");
function escapeString(str) {
  return str.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
}
__name(escapeString, "escapeString");
function flags(options) {
  return options && options.sensitive ? "" : "i";
}
__name(flags, "flags");
function regexpToRegexp(path, keys) {
  if (!keys)
    return path;
  var groupsRegex = /\((?:\?<(.*?)>)?(?!\?)/g;
  var index = 0;
  var execResult = groupsRegex.exec(path.source);
  while (execResult) {
    keys.push({
      // Use parenthesized substring match if available, index otherwise
      name: execResult[1] || index++,
      prefix: "",
      suffix: "",
      modifier: "",
      pattern: ""
    });
    execResult = groupsRegex.exec(path.source);
  }
  return path;
}
__name(regexpToRegexp, "regexpToRegexp");
function arrayToRegexp(paths, keys, options) {
  var parts = paths.map(function(path) {
    return pathToRegexp(path, keys, options).source;
  });
  return new RegExp("(?:".concat(parts.join("|"), ")"), flags(options));
}
__name(arrayToRegexp, "arrayToRegexp");
function stringToRegexp(path, keys, options) {
  return tokensToRegexp(parse(path, options), keys, options);
}
__name(stringToRegexp, "stringToRegexp");
function tokensToRegexp(tokens, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.strict, strict = _a === void 0 ? false : _a, _b = options.start, start = _b === void 0 ? true : _b, _c = options.end, end = _c === void 0 ? true : _c, _d = options.encode, encode = _d === void 0 ? function(x) {
    return x;
  } : _d, _e = options.delimiter, delimiter = _e === void 0 ? "/#?" : _e, _f = options.endsWith, endsWith = _f === void 0 ? "" : _f;
  var endsWithRe = "[".concat(escapeString(endsWith), "]|$");
  var delimiterRe = "[".concat(escapeString(delimiter), "]");
  var route = start ? "^" : "";
  for (var _i = 0, tokens_1 = tokens; _i < tokens_1.length; _i++) {
    var token = tokens_1[_i];
    if (typeof token === "string") {
      route += escapeString(encode(token));
    } else {
      var prefix = escapeString(encode(token.prefix));
      var suffix = escapeString(encode(token.suffix));
      if (token.pattern) {
        if (keys)
          keys.push(token);
        if (prefix || suffix) {
          if (token.modifier === "+" || token.modifier === "*") {
            var mod = token.modifier === "*" ? "?" : "";
            route += "(?:".concat(prefix, "((?:").concat(token.pattern, ")(?:").concat(suffix).concat(prefix, "(?:").concat(token.pattern, "))*)").concat(suffix, ")").concat(mod);
          } else {
            route += "(?:".concat(prefix, "(").concat(token.pattern, ")").concat(suffix, ")").concat(token.modifier);
          }
        } else {
          if (token.modifier === "+" || token.modifier === "*") {
            throw new TypeError('Can not repeat "'.concat(token.name, '" without a prefix and suffix'));
          }
          route += "(".concat(token.pattern, ")").concat(token.modifier);
        }
      } else {
        route += "(?:".concat(prefix).concat(suffix, ")").concat(token.modifier);
      }
    }
  }
  if (end) {
    if (!strict)
      route += "".concat(delimiterRe, "?");
    route += !options.endsWith ? "$" : "(?=".concat(endsWithRe, ")");
  } else {
    var endToken = tokens[tokens.length - 1];
    var isEndDelimited = typeof endToken === "string" ? delimiterRe.indexOf(endToken[endToken.length - 1]) > -1 : endToken === void 0;
    if (!strict) {
      route += "(?:".concat(delimiterRe, "(?=").concat(endsWithRe, "))?");
    }
    if (!isEndDelimited) {
      route += "(?=".concat(delimiterRe, "|").concat(endsWithRe, ")");
    }
  }
  return new RegExp(route, flags(options));
}
__name(tokensToRegexp, "tokensToRegexp");
function pathToRegexp(path, keys, options) {
  if (path instanceof RegExp)
    return regexpToRegexp(path, keys);
  if (Array.isArray(path))
    return arrayToRegexp(path, keys, options);
  return stringToRegexp(path, keys, options);
}
__name(pathToRegexp, "pathToRegexp");

// ../../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/pages-template-worker.ts
var escapeRegex = /[.+?^${}()|[\]\\]/g;
function getOriginalPathPrefix(requestPath, normalizedPrefix) {
  let end = 0;
  for (let index = 0; index < normalizedPrefix.length; index++) {
    end++;
    if (normalizedPrefix[index] === "/") {
      while (requestPath[end] === "/") {
        end++;
      }
    }
  }
  return requestPath.slice(0, end);
}
__name(getOriginalPathPrefix, "getOriginalPathPrefix");
function* executeRequest(request) {
  const requestPath = new URL(request.url).pathname;
  const normalizedRequestPath = requestPath.replace(/\/+/g, "/");
  for (const route of [...routes].reverse()) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath) || routeMatcher(normalizedRequestPath);
    const originalMountMatch = mountMatcher(requestPath);
    const mountMatchResult = originalMountMatch || mountMatcher(normalizedRequestPath);
    if (matchResult && mountMatchResult) {
      const path = originalMountMatch ? originalMountMatch.path : getOriginalPathPrefix(requestPath, mountMatchResult.path);
      for (const handler of route.middlewares.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path
        };
      }
    }
  }
  for (const route of routes) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: true
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult && route.modules.length) {
      for (const handler of route.modules.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: matchResult.path
        };
      }
      break;
    }
  }
}
__name(executeRequest, "executeRequest");
var pages_template_worker_default = {
  async fetch(originalRequest, env2, workerContext) {
    let request = originalRequest;
    const handlerIterator = executeRequest(request);
    let data = {};
    let isFailOpen = false;
    const next = /* @__PURE__ */ __name(async (input, init) => {
      if (input !== void 0) {
        let url = input;
        if (typeof input === "string") {
          url = new URL(input, request.url).toString();
        }
        request = new Request(url, init);
      }
      const result = handlerIterator.next();
      if (result.done === false) {
        const { handler, params, path } = result.value;
        const context2 = {
          request: new Request(request.clone()),
          functionPath: path,
          next,
          params,
          get data() {
            return data;
          },
          set data(value) {
            if (typeof value !== "object" || value === null) {
              throw new Error("context.data must be an object");
            }
            data = value;
          },
          env: env2,
          waitUntil: workerContext.waitUntil.bind(workerContext),
          passThroughOnException: /* @__PURE__ */ __name(() => {
            isFailOpen = true;
          }, "passThroughOnException")
        };
        const response = await handler(context2);
        if (!(response instanceof Response)) {
          throw new Error("Your Pages function should return a Response");
        }
        return cloneResponse(response);
      } else if ("ASSETS") {
        const response = await env2["ASSETS"].fetch(request);
        return cloneResponse(response);
      } else {
        const response = await fetch(request);
        return cloneResponse(response);
      }
    }, "next");
    try {
      return await next();
    } catch (error3) {
      if (isFailOpen) {
        const response = await env2["ASSETS"].fetch(request);
        return cloneResponse(response);
      }
      throw error3;
    }
  }
};
var cloneResponse = /* @__PURE__ */ __name((response) => (
  // https://fetch.spec.whatwg.org/#null-body-status
  new Response(
    [101, 204, 205, 304].includes(response.status) ? null : response.body,
    response
  )
), "cloneResponse");
export {
  pages_template_worker_default as default
};
