// Runs the ___TESTS___ scenarios of template.tpl in Node with a minimal
// emulation of the GTM sandbox APIs and test helpers (mock, assertApi,
// assertThat, runCode). It checks the template logic only; the real GTM
// sandbox and permission checks still need the test run in the template editor.
//
// Usage: node res/run-tests.js [template.tpl]   (VERBOSE=1 shows logToConsole)
const fs = require('fs');
const path = require('path');
const util = require('util');
const crypto = require('crypto');

const tplPath = process.argv[2] || path.join(__dirname, '..', 'template.tpl');
const sections = {};
let current = null;
for (const line of fs.readFileSync(tplPath, 'utf8').split(/\r?\n/)) {
  const m = line.match(/^___([A-Z_]+)___$/);
  if (m) { current = m[1]; sections[current] = []; continue; }
  if (current) sections[current].push(line);
}
const code = (sections.SANDBOXED_JS_FOR_WEB_TEMPLATE || sections.SANDBOXED_JS_FOR_SERVER).join('\n');
const tests = parseTests(sections.TESTS);

// Parses the fixed YAML layout GTM writes for ___TESTS___:
// "scenarios:", "- name: ...", "  code: |-" blocks and a final "setup: |-" block.
function parseTests(lines) {
  const result = { scenarios: [], setup: '' };
  let target = null;
  let indent = 0;
  for (const line of lines) {
    let m;
    if ((m = line.match(/^- name: (.*)$/))) {
      result.scenarios.push({ name: m[1].replace(/^['"]|['"]$/g, ''), code: [] });
      target = null;
    } else if (/^  code: \|-$/.test(line)) {
      target = result.scenarios[result.scenarios.length - 1].code; indent = 4;
    } else if (/^setup: \|-$/.test(line)) {
      result.setup = []; target = result.setup; indent = 2;
    } else if (target) {
      target.push(line.slice(indent));
    }
  }
  result.scenarios.forEach(s => { s.code = s.code.join('\n'); });
  result.setup = (result.setup || []).join('\n');
  return result;
}

function strip(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }

let failures = 0;
for (const sc of tests.scenarios) {
  const storage = new Map();
  const calls = {};
  const mocks = {};
  const record = (name, args) => { (calls[name] = calls[name] || []).push(args); };
  const defaults = {
    addConsentListener: () => {},
    callInWindow: () => undefined,
    copyFromWindow: () => undefined,
    copyFromDataLayer: () => undefined,
    createQueue: () => () => {},
    decodeUriComponent: decodeURIComponent,
    encodeUriComponent: encodeURIComponent,
    getAllEventData: () => ({}),
    getCookieValues: () => [],
    getContainerVersion: () => ({ debugMode: false, previewMode: false }),
    getRemoteAddress: () => undefined,
    parseUrl: (u) => {
      try {
        const url = new URL(u);
        const searchParams = {};
        url.searchParams.forEach((v, k) => {
          searchParams[k] = k in searchParams ? [].concat(searchParams[k], v) : v;
        });
        return { href: url.href, origin: url.origin, protocol: url.protocol, username: url.username,
          password: url.password, host: url.host, hostname: url.hostname, port: url.port,
          pathname: url.pathname, search: url.search, searchParams: searchParams, hash: url.hash };
      } catch (e) { return undefined; }
    },
    getRequestHeader: () => undefined,
    sendHttpRequest: () => {},
    getType: (v) => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v,
    injectScript: () => {},
    isConsentGranted: () => true,
    JSON: { parse: (s) => { try { return JSON.parse(s); } catch (e) { return undefined; } }, stringify: JSON.stringify },
    logToConsole: (...a) => { if (process.env.VERBOSE) console.log('    log:', ...a.map(x => typeof x === 'string' ? x : util.inspect(x, {depth: 5}))); },
    makeInteger: (v) => Math.trunc(Number(v)),
    makeNumber: (v) => Number(v),
    makeString: (v) => String(v),
    Math: Math,
    Object: { keys: Object.keys, values: Object.values, entries: Object.entries },
    setInWindow: () => true,
    sha256Sync: (v, o) => crypto.createHash('sha256').update(String(v))
      .digest(o && o.outputEncoding === 'hex' ? 'hex' : 'base64'),
    toBase64: (v) => Buffer.from(String(v), 'utf8').toString('base64'),
    templateStorage: {
      getItem: (k) => storage.get(k), setItem: (k, v) => storage.set(k, v),
      removeItem: (k) => storage.delete(k), clear: () => storage.clear()
    },
  };
  const api = (name) => {
    if (['JSON', 'Math', 'Object', 'templateStorage'].includes(name)) return defaults[name];
    return (...args) => { record(name, args); return (mocks[name] || defaults[name])(...args); };
  };
  const mock = (name, fn) => { mocks[name] = fn; };
  const assertApi = (name) => ({
    wasCalled: () => { if (!calls[name]) throw new Error(name + ' was not called'); },
    wasNotCalled: () => { if (calls[name]) throw new Error(name + ' was called'); },
    wasCalledWith: (...args) => {
      if (!(calls[name] || []).some(c => util.isDeepStrictEqual(strip(c), strip(args))))
        throw new Error(name + ' not called with ' + JSON.stringify(args) + ', calls: ' + JSON.stringify(calls[name]));
    },
  });
  const assertThat = (actual) => ({
    isEqualTo: (expected) => {
      if (!util.isDeepStrictEqual(strip(actual), strip(expected)))
        throw new Error('expected ' + JSON.stringify(expected) + '\n      actual   ' + JSON.stringify(actual));
    },
  });
  const runCode = (data) => {
    const d = Object.assign({}, data, {
      gtmOnSuccess: () => record('gtmOnSuccess', []),
      gtmOnFailure: () => record('gtmOnFailure', []),
    });
    new Function('require', 'data', code)(api, d);
  };
  try {
    new Function('require', 'mock', 'assertApi', 'assertThat', 'runCode',
      tests.setup + '\n' + sc.code)(api, mock, assertApi, assertThat, runCode);
    console.log('PASS', sc.name);
  } catch (e) {
    failures++;
    console.log('FAIL', sc.name, '\n     ', e.message);
  }
}
process.exit(failures ? 1 : 0);
