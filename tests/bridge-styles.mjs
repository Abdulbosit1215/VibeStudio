// Runs the real preview bridge against a small stand-in page, with no browser, to check that a
// selected element's computed styles are read again after a screen-size switch (issue #6).
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { getBridgeScript } from '../dist/server/bridge-script.js';

// A permissive stand-in: any property is another stand-in and any call returns one, so the parts
// of the DOM this check does not care about (overlays, fonts, observers) quietly work.
function loose() {
  const fn = function () {};
  return new Proxy(fn, {
    get(target, key) {
      if (key === Symbol.toPrimitive) return () => '';
      if (key === 'length') return 0;
      if (key === Symbol.iterator) return [][Symbol.iterator].bind([]);
      if (key === 'then') return undefined;
      if (!(key in target)) target[key] = loose();
      return target[key];
    },
    apply() {
      return loose();
    },
  });
}

let styles = { fontSize: '112px', lineHeight: '79.52px', width: '1424px', height: '79.5156px' };
let rect = { left: 8, top: 21, width: 1424, height: 80 };

const heading = Object.assign(loose(), {
  nodeType: 1,
  tagName: 'H1',
  id: 'title',
  classList: [],
  attributes: [],
  children: [],
  childNodes: [],
  textContent: 'Ocean air.',
  outerHTML: '<h1 id="title">Ocean air.</h1>',
  style: {},
  parentElement: null,
  getBoundingClientRect: () => rect,
  hasAttribute: () => false,
  getAttribute: () => null,
  closest: () => null,
});

const listeners = {};
const posted = [];
const parent = { postMessage: (msg) => posted.push(msg) };
const document = Object.assign(loose(), {
  contains: () => true,
  querySelector: (sel) => (sel === '#title' ? heading : null),
  querySelectorAll: () => [],
  addEventListener: () => {},
});
const window = Object.assign(loose(), {
  parent,
  innerWidth: 1440,
  innerHeight: 900,
  addEventListener: (type, fn) => {
    (listeners[type] ||= []).push(fn);
  },
  getComputedStyle: () => ({ ...styles, getPropertyValue: (k) => styles[k] || '' }),
  CSS: { escape: (s) => s },
});
window.window = window;
window.__VIBESTUDIO_BRIDGE__ = false; // the stand-in would otherwise say the bridge already loaded

const context = vm.createContext({
  window,
  document,
  console,
  setTimeout,
  clearTimeout,
  requestAnimationFrame: (fn) => setTimeout(fn, 0),
  MutationObserver: class { observe() {} disconnect() {} },
  ResizeObserver: class { observe() {} disconnect() {} },
  Node: { ELEMENT_NODE: 1, TEXT_NODE: 3 },
  Element: function Element() {},
  HTMLElement: function HTMLElement() {},
});
vm.runInContext(getBridgeScript(), context);

const send = (type, payload) =>
  (listeners.message || []).forEach((fn) => fn({ source: parent, data: { target: 'vibestudio-bridge', type, payload } }));
const last = (type) => [...posted].reverse().find((m) => m.type === type)?.payload;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Select the heading at the Desktop size.
send('vs:select-selector', { selector: '#title' });
const selected = last('element:selected');
assert.ok(selected, 'bridge reported the selection');
assert.equal(selected.computedStyles.fontSize, '112px');

// Switch to the Phone size: the media query now gives a smaller heading.
styles = { fontSize: '62.4px', lineHeight: '44.304px', width: '374px', height: '44.2969px' };
rect = { left: 8, top: 21, width: 374, height: 44 };
window.innerWidth = 390;
(listeners.resize || []).forEach((fn) => fn());
await wait(150);
const resized = last('element:styles');
assert.ok(resized, 'a resize sends fresh styles for the selection');
assert.equal(resized.selector, selected.selector);
assert.equal(resized.computedStyles.fontSize, '62.4px', 'font size follows the new breakpoint');
assert.equal(resized.computedStyles.lineHeight, '44.304px');
assert.equal(resized.computedStyles.width, '374px');
assert.equal(resized.rect.width, 374);

// A capture asks again and gets an answer tagged with its own request id.
styles = { ...styles, fontSize: '60px' };
send('vs:refresh-selection', { requestId: 'st_test' });
const answered = last('element:styles');
assert.equal(answered.requestId, 'st_test');
assert.equal(answered.computedStyles.fontSize, '60px', 'refresh reads the live value at capture time');

// With nothing selected, the request still gets an answer so the capture does not wait.
send('vs:clear-selection');
send('vs:refresh-selection', { requestId: 'st_empty' });
const empty = last('element:styles');
assert.equal(empty.requestId, 'st_empty');
assert.equal(empty.computedStyles, undefined);

console.log('BRIDGE STYLE REFRESH CHECKS PASSED');
