/**
 * Returns the browser-side inspector & live-edit bridge injected into previewed pages.
 * Delivers Chrome DevTools-grade hover spotlighting (with visual margin/padding guides +
 * live HTML/CSS code peek) translated into friendly human labels for non-coders.
 */
export function getBridgeScript(): string {
  return `(() => {
  if (window.__VIBESTUDIO_BRIDGE__) return;
  window.__VIBESTUDIO_BRIDGE__ = true;

  const OVERLAY_ATTR = 'data-vibestudio-internal';
  let mode = 'inspect'; // 'inspect' | 'interact'
  let selectedEl = null;
  let hoveredEl = null;
  let hoverThrottle = null;
  const originalInlineStyles = new WeakMap();
  const originalTexts = new WeakMap();

  const STYLE_KEYS = [
    'color', 'backgroundColor', 'backgroundImage',
    'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'textAlign',
    'display', 'position', 'flexDirection', 'justifyContent', 'alignItems', 'gap',
    'width', 'height', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
    'marginTop', 'marginRight', 'marginBottom', 'marginLeft',
    'borderWidth', 'borderStyle', 'borderColor', 'borderRadius',
    'boxShadow', 'opacity', 'zIndex'
  ];

  // DevTools-inspired crisp visual highlight overlays (margin + padding + content)
  const overlayRoot = document.createElement('div');
  overlayRoot.setAttribute(OVERLAY_ATTR, 'true');
  overlayRoot.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483640;font-family:Inter,system-ui,-apple-system,sans-serif;';

  const marginBox = document.createElement('div');
  marginBox.setAttribute(OVERLAY_ATTR, 'true');
  marginBox.style.cssText = 'position:fixed;background:rgba(249,115,22,0.14);pointer-events:none;display:none;box-sizing:border-box;';

  const hoverBox = document.createElement('div');
  hoverBox.setAttribute(OVERLAY_ATTR, 'true');
  hoverBox.style.cssText = 'position:fixed;border:1.5px solid #38bdf8;background:rgba(56,189,248,0.09);pointer-events:none;display:none;box-sizing:border-box;border-radius:3px;transition:all 45ms ease-out;';

  const paddingOverlay = document.createElement('div');
  paddingOverlay.setAttribute(OVERLAY_ATTR, 'true');
  paddingOverlay.style.cssText = 'position:absolute;inset:0;border-style:solid;border-color:rgba(16,185,129,0.22);pointer-events:none;box-sizing:border-box;';
  hoverBox.appendChild(paddingOverlay);

  const hoverBadge = document.createElement('div');
  hoverBadge.setAttribute(OVERLAY_ATTR, 'true');
  hoverBadge.style.cssText = 'position:absolute;top:-28px;left:0;background:#111318;color:#f8fafc;border:1px solid rgba(56,189,248,0.65);font-size:11.5px;font-weight:600;padding:3px 9px;border-radius:6px;white-space:nowrap;line-height:16px;box-shadow:0 6px 18px rgba(0,0,0,0.45);display:flex;align-items:center;gap:6px;';
  hoverBox.appendChild(hoverBadge);

  const selectBox = document.createElement('div');
  selectBox.setAttribute(OVERLAY_ATTR, 'true');
  selectBox.style.cssText = 'position:fixed;border:2px solid #3b82f6;background:rgba(59,130,246,0.05);pointer-events:none;display:none;box-sizing:border-box;border-radius:3px;box-shadow:0 0 0 1px rgba(255,255,255,0.45) inset;';

  const selectBadge = document.createElement('div');
  selectBadge.setAttribute(OVERLAY_ATTR, 'true');
  selectBadge.style.cssText = 'position:absolute;top:-26px;left:-2px;background:#2563eb;color:#fff;font-size:11px;font-weight:600;padding:2px 8px;border-radius:5px 5px 5px 0;white-space:nowrap;line-height:17px;box-shadow:0 4px 12px rgba(37,99,235,0.45);';
  selectBox.appendChild(selectBadge);

  overlayRoot.appendChild(marginBox);
  overlayRoot.appendChild(hoverBox);
  overlayRoot.appendChild(selectBox);

  function mountOverlay() {
    if (document.documentElement && !overlayRoot.parentNode) {
      document.documentElement.appendChild(overlayRoot);
    }
  }

  function isInternal(el) {
    if (!el || el.nodeType !== 1) return true;
    if (el === document.documentElement || el === document.body) return false;
    return Boolean(el.closest && el.closest('[' + OVERLAY_ATTR + ']'));
  }

  function cssEscape(str) {
    if (window.CSS && typeof window.CSS.escape === 'function') return window.CSS.escape(str);
    return String(str).replace(/([^a-zA-Z0-9_-])/g, '\\\\$1');
  }

  function friendlyRoleFor(el) {
    const tag = el.tagName.toLowerCase();
    const cls = (el.className && typeof el.className === 'string' ? el.className : '').toLowerCase();
    const role = (el.getAttribute('role') || '').toLowerCase();
    if (tag === 'button' || role === 'button' || cls.includes('btn') || cls.includes('button')) return 'Button';
    if (tag === 'a') return cls.includes('brand') ? 'Brand Logo' : 'Link';
    if (tag === 'h1') return 'Main Headline';
    if (tag === 'h2') return 'Section Heading';
    if (tag === 'h3' || tag === 'h4') return 'Subheading';
    if (tag === 'p') return 'Paragraph';
    if (tag === 'img' || tag === 'picture' || tag === 'svg') return 'Image / Graphic';
    if (tag === 'nav') return 'Navigation';
    if (tag === 'header') return 'Header Bar';
    if (tag === 'footer') return 'Footer';
    if (tag === 'section') return 'Page Section';
    if (tag === 'article' || cls.includes('card')) return 'Card';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return 'Form Field';
    if (tag === 'ul' || tag === 'ol' || tag === 'li') return 'List Item';
    if (tag === 'span' || tag === 'small' || tag === 'strong' || tag === 'label') return 'Text Label';
    if (tag === 'video') return 'Video';
    if (tag === 'aside') return 'Sidebar';
    return 'Container';
  }

  function friendlyNameFor(el) {
    const role = friendlyRoleFor(el);
    const text = (el.textContent || '').replace(/\\s+/g, ' ').trim();
    if (text && text.length <= 28 && isLeafTextElement(el)) {
      return role + ' — "' + text + '"';
    }
    if (el.getAttribute('aria-label')) {
      return role + ' — ' + el.getAttribute('aria-label').slice(0, 26);
    }
    if (el.id) {
      const cleanId = el.id.replace(/[-_]+/g, ' ').replace(/\\b\\w/g, (c) => c.toUpperCase());
      return role + ' (' + cleanId + ')';
    }
    return role;
  }

  function formatElementHtml(el) {
    try {
      const clone = el.cloneNode(false);
      let openTag = clone.outerHTML || ('<' + el.tagName.toLowerCase() + '>');
      const text = (el.textContent || '').replace(/\\s+/g, ' ').trim();
      const closeMatch = openTag.match(/<\\/[a-zA-Z0-9-]+>$/);
      if (closeMatch) {
        const start = openTag.slice(0, -closeMatch[0].length);
        const inner = el.children.length > 0
          ? ' ... (' + el.children.length + ' inner items) ... '
          : text ? text.slice(0, 80) : '';
        openTag = start + inner + closeMatch[0];
      }
      return openTag.slice(0, 360);
    } catch {
      return '<' + el.tagName.toLowerCase() + '>';
    }
  }

  function formatCssSnippet(el, cs) {
    const lines = [computeSelector(el) + ' {'];
    if (cs.color) lines.push('  color: ' + cs.color + ';');
    if (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)') {
      lines.push('  background: ' + cs.backgroundColor + ';');
    }
    if (cs.fontFamily) lines.push('  font-family: ' + cs.fontFamily.split(',')[0] + ';');
    if (cs.fontSize) lines.push('  font-size: ' + cs.fontSize + ';');
    if (cs.fontWeight && cs.fontWeight !== '400') lines.push('  font-weight: ' + cs.fontWeight + ';');
    if (cs.borderRadius && cs.borderRadius !== '0px') lines.push('  border-radius: ' + cs.borderRadius + ';');
    if (cs.padding && cs.padding !== '0px') lines.push('  padding: ' + cs.padding + ';');
    lines.push('}');
    return lines.join('\\n');
  }

  function computeSelector(el) {
    if (!el || el.nodeType !== 1) return '';
    if (el === document.body) return 'body';
    if (el.id && document.querySelectorAll('#' + cssEscape(el.id)).length === 1) {
      return '#' + cssEscape(el.id);
    }
    const parts = [];
    let cur = el;
    while (cur && cur.nodeType === 1 && cur !== document.documentElement) {
      let seg = cur.tagName.toLowerCase();
      if (cur.id && document.querySelectorAll('#' + cssEscape(cur.id)).length === 1) {
        parts.unshift('#' + cssEscape(cur.id));
        break;
      }
      const cls = Array.from(cur.classList || []).filter((c) => c && !c.startsWith('vs-')).slice(0, 2);
      if (cls.length) {
        seg += '.' + cls.map(cssEscape).join('.');
      }
      const parent = cur.parentElement;
      if (parent) {
        const sameTag = Array.from(parent.children).filter((c) => c.tagName === cur.tagName);
        if (sameTag.length > 1) {
          const idx = sameTag.indexOf(cur) + 1;
          seg += ':nth-of-type(' + idx + ')';
        }
      }
      parts.unshift(seg);
      const candidate = parts.join(' > ');
      try {
        if (document.querySelectorAll(candidate).length === 1) return candidate;
      } catch {}
      cur = cur.parentElement;
    }
    return parts.join(' > ');
  }

  function extractSourceHint(el) {
    const hint = {};
    if (el.dataset) {
      if (el.dataset.sourceFile || el.dataset.vsFile) hint.file = el.dataset.sourceFile || el.dataset.vsFile;
      if (el.dataset.sourceLine || el.dataset.vsLine) hint.line = Number(el.dataset.sourceLine || el.dataset.vsLine);
      if (el.dataset.component || el.dataset.testid) hint.component = el.dataset.component || el.dataset.testid;
    }
    try {
      const fiberKey = Object.keys(el).find((k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
      if (fiberKey) {
        let fiber = el[fiberKey];
        for (let i = 0; i < 8 && fiber; i++) {
          if (fiber._debugSource && !hint.file) {
            hint.file = fiber._debugSource.fileName;
            hint.line = fiber._debugSource.lineNumber;
          }
          if (typeof fiber.type === 'function' && !hint.component) {
            hint.component = fiber.type.displayName || fiber.type.name;
          }
          fiber = fiber.return;
        }
      }
    } catch {}
    return Object.keys(hint).length ? hint : undefined;
  }

  function isLeafTextElement(el) {
    const childElements = Array.from(el.children || []).filter((c) => !isInternal(c));
    return childElements.length === 0 && (el.textContent || '').trim().length > 0;
  }

  function rgbStringToHex(col) {
    if (!col || col === 'transparent' || col === 'rgba(0, 0, 0, 0)') return null;
    const m = col.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/i);
    if (!m) return null;
    if (m[4] !== undefined && Number(m[4]) < 0.08) return null;
    const h = (n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
    return '#' + h(m[1]) + h(m[2]) + h(m[3]);
  }

  function extractPageColors() {
    const counts = new Map();
    const els = Array.from(document.querySelectorAll('body, header, nav, section, button, a, h1, h2, h3, p, article, div')).slice(0, 180);
    for (const el of els) {
      if (isInternal(el)) continue;
      const cs = window.getComputedStyle(el);
      for (const prop of ['backgroundColor', 'color', 'borderColor']) {
        const hex = rgbStringToHex(cs[prop]);
        if (hex) counts.set(hex, (counts.get(hex) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14)
      .map((x) => x[0]);
  }

  function serializeElement(el) {
    const rect = el.getBoundingClientRect();
    const cs = window.getComputedStyle(el);
    const computedStyles = {};
    const inlineStyles = {};
    for (const key of STYLE_KEYS) {
      computedStyles[key] = cs[key] || '';
      if (el.style && el.style[key]) {
        inlineStyles[key] = el.style[key];
      }
    }
    const rawHtml = (el.outerHTML || '').replace(/\\s+/g, ' ').trim();
    return {
      selector: computeSelector(el),
      friendlyName: friendlyNameFor(el),
      roleLabel: friendlyRoleFor(el),
      tag: el.tagName.toLowerCase(),
      domId: el.id || undefined,
      classes: Array.from(el.classList || []),
      textContent: (el.textContent || '').trim().slice(0, 500),
      isLeafText: isLeafTextElement(el),
      outerHtmlPreview: rawHtml.slice(0, 320),
      formattedCode: formatElementHtml(el),
      cssSnippet: formatCssSnippet(el, cs),
      sourceHint: extractSourceHint(el),
      rect: {
        x: Math.round(rect.left),
        y: Math.round(rect.top),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      },
      computedStyles,
      inlineStyles,
    };
  }

  function serializeHover(el) {
    const rect = el.getBoundingClientRect();
    const cs = window.getComputedStyle(el);
    return {
      selector: computeSelector(el),
      friendlyName: friendlyNameFor(el),
      roleLabel: friendlyRoleFor(el),
      tag: el.tagName.toLowerCase(),
      rect: {
        x: Math.round(rect.left),
        y: Math.round(rect.top),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      },
      formattedCode: formatElementHtml(el),
      cssSnippet: formatCssSnippet(el, cs),
      sourceHint: extractSourceHint(el),
      color: cs.color || '',
      backgroundColor: cs.backgroundColor || '',
      fontFamily: (cs.fontFamily || '').split(',')[0].replace(/['"]/g, ''),
      fontSize: cs.fontSize || '',
    };
  }

  function updateHoverOverlay(el) {
    if (!el || !document.contains(el) || mode !== 'inspect' || el === selectedEl) {
      hoverBox.style.display = 'none';
      marginBox.style.display = 'none';
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      hoverBox.style.display = 'none';
      marginBox.style.display = 'none';
      return;
    }
    const cs = window.getComputedStyle(el);
    const mt = parseFloat(cs.marginTop) || 0;
    const mr = parseFloat(cs.marginRight) || 0;
    const mb = parseFloat(cs.marginBottom) || 0;
    const ml = parseFloat(cs.marginLeft) || 0;

    if (mt || mr || mb || ml) {
      marginBox.style.display = 'block';
      marginBox.style.left = (rect.left - ml) + 'px';
      marginBox.style.top = (rect.top - mt) + 'px';
      marginBox.style.width = (rect.width + ml + mr) + 'px';
      marginBox.style.height = (rect.height + mt + mb) + 'px';
    } else {
      marginBox.style.display = 'none';
    }

    hoverBox.style.display = 'block';
    hoverBox.style.left = rect.left + 'px';
    hoverBox.style.top = rect.top + 'px';
    hoverBox.style.width = rect.width + 'px';
    hoverBox.style.height = rect.height + 'px';

    paddingOverlay.style.borderTopWidth = cs.paddingTop || '0px';
    paddingOverlay.style.borderRightWidth = cs.paddingRight || '0px';
    paddingOverlay.style.borderBottomWidth = cs.paddingBottom || '0px';
    paddingOverlay.style.borderLeftWidth = cs.paddingLeft || '0px';

    hoverBadge.textContent = friendlyRoleFor(el) + ' · ' + Math.round(rect.width) + '×' + Math.round(rect.height);
    hoverBadge.style.top = rect.top < 32 ? (rect.height + 6) + 'px' : '-28px';
  }

  function updateSelectOverlay(el) {
    if (!el || !document.contains(el)) {
      selectBox.style.display = 'none';
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      selectBox.style.display = 'none';
      return;
    }
    selectBox.style.display = 'block';
    selectBox.style.left = rect.left + 'px';
    selectBox.style.top = rect.top + 'px';
    selectBox.style.width = rect.width + 'px';
    selectBox.style.height = rect.height + 'px';
    selectBadge.textContent = friendlyRoleFor(el);
    selectBadge.style.top = rect.top < 28 ? (rect.height + 4) + 'px' : '-25px';
  }

  function refreshBoxes() {
    updateSelectOverlay(selectedEl);
    updateHoverOverlay(hoveredEl);
    if (selectedEl && document.contains(selectedEl)) {
      const r = selectedEl.getBoundingClientRect();
      post('element:rect', {
        x: Math.round(r.left),
        y: Math.round(r.top),
        width: Math.round(r.width),
        height: Math.round(r.height),
      });
    }
  }

  function buildDomTree(el, depth = 0, maxDepth = 6) {
    if (!el || el.nodeType !== 1 || isInternal(el)) return null;
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'LINK', 'META', 'BR'].includes(el.tagName)) return null;
    const selector = computeSelector(el);
    const children = [];
    if (depth < maxDepth) {
      for (const child of Array.from(el.children || [])) {
        const node = buildDomTree(child, depth + 1, maxDepth);
        if (node) children.push(node);
        if (children.length >= 60) break;
      }
    }
    const directText = Array.from(el.childNodes)
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent || '')
      .join(' ')
      .trim()
      .slice(0, 50);

    return {
      id: selector,
      tag: friendlyRoleFor(el),
      domId: el.id || undefined,
      classes: Array.from(el.classList || []).slice(0, 3),
      selector,
      textPreview: directText || undefined,
      childCount: el.children ? el.children.length : 0,
      children,
      hidden: el.style.visibility === 'hidden' || el.style.display === 'none',
    };
  }

  // Forward Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y to the studio so undo works while the page has focus.
  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = String(e.key).toLowerCase();
    if (k !== 'z' && k !== 'y') return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    e.preventDefault();
    post('key:history', { redo: k === 'y' || e.shiftKey });
  }, true);

  function post(type, payload) {
    try {
      window.parent.postMessage({ source: 'vibestudio-bridge', type, payload }, '*');
    } catch {}
  }

  function selectElement(el, scrollIntoView = false) {
    if (!el || isInternal(el)) return;
    selectedEl = el;
    if (scrollIntoView) {
      try { el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' }); } catch {}
    }
    refreshBoxes();
    post('element:selected', serializeElement(el));
  }

  document.addEventListener('mousemove', (e) => {
    if (mode !== 'inspect') return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || isInternal(el)) {
      hoveredEl = null;
      updateHoverOverlay(null);
      post('element:hovered', null);
      return;
    }
    if (hoveredEl !== el) {
      hoveredEl = el;
      updateHoverOverlay(el);
      if (hoverThrottle) clearTimeout(hoverThrottle);
      hoverThrottle = setTimeout(() => {
        if (hoveredEl === el) post('element:hovered', serializeHover(el));
      }, 28);
    }
  }, true);

  document.addEventListener('mouseleave', () => {
    hoveredEl = null;
    updateHoverOverlay(null);
    post('element:hovered', null);
  });

  document.addEventListener('click', (e) => {
    if (mode !== 'inspect') return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || isInternal(el)) return;
    e.preventDefault();
    e.stopPropagation();
    selectElement(el, false);
  }, true);

  document.addEventListener('dblclick', (e) => {
    if (mode !== 'inspect') return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || isInternal(el) || !isLeafTextElement(el)) return;
    e.preventDefault();
    e.stopPropagation();
    const before = (el.textContent || '').trim();
    if (!originalTexts.has(el)) originalTexts.set(el, before);
    el.setAttribute('contenteditable', 'true');
    el.style.outline = '2px solid #3b82f6';
    el.focus();
    const finish = () => {
      el.removeAttribute('contenteditable');
      el.style.outline = '';
      const after = (el.textContent || '').trim();
      if (after !== before) {
        post('element:text-edited', {
          selector: computeSelector(el),
          elementLabel: friendlyNameFor(el),
          before,
          after,
        });
      }
      selectElement(el, false);
      el.removeEventListener('blur', finish);
      el.removeEventListener('keydown', onKey);
    };
    const onKey = (ke) => {
      if (ke.key === 'Enter' && !ke.shiftKey) {
        ke.preventDefault();
        el.blur();
      } else if (ke.key === 'Escape') {
        el.textContent = before;
        el.blur();
      }
    };
    el.addEventListener('blur', finish);
    el.addEventListener('keydown', onKey);
  }, true);

  window.addEventListener('scroll', refreshBoxes, true);
  window.addEventListener('resize', () => {
    refreshBoxes();
    scheduleStyleRefresh();
  });

  // A screen-size switch can change which media queries apply, so the selected element's
  // computed styles (font size, width, padding...) must be read again, not only its box.
  let styleRefreshTimer = null;
  function selectionStyles() {
    if (!selectedEl || !document.contains(selectedEl)) return null;
    const info = serializeElement(selectedEl);
    return {
      selector: info.selector,
      rect: info.rect,
      computedStyles: info.computedStyles,
      inlineStyles: info.inlineStyles,
      cssSnippet: info.cssSnippet,
    };
  }
  function scheduleStyleRefresh() {
    clearTimeout(styleRefreshTimer);
    styleRefreshTimer = setTimeout(() => {
      const styles = selectionStyles();
      if (styles) post('element:styles', styles);
    }, 80);
  }

  window.addEventListener('message', (event) => {
    // Commands come only from the studio window that embeds this page, never from the page's own
    // scripts, ads or nested frames.
    if (event.source !== window.parent || window.parent === window) return;
    const msg = event.data;
    if (!msg || msg.target !== 'vibestudio-bridge') return;

    if (msg.type === 'vs:set-mode') {
      mode = msg.payload?.mode === 'interact' ? 'interact' : 'inspect';
      if (mode === 'interact') {
        hoveredEl = null;
        updateHoverOverlay(null);
        post('element:hovered', null);
      }
      refreshBoxes();
    } else if (msg.type === 'vs:refresh-selection') {
      // Answered right away so a capture can pair the screenshot with styles read at the same moment.
      post('element:styles', { ...(selectionStyles() || {}), requestId: msg.payload?.requestId });
    } else if (msg.type === 'vs:clear-selection') {
      selectedEl = null;
      refreshBoxes();
    } else if (msg.type === 'vs:get-tree') {
      const tree = buildDomTree(document.body);
      post('dom:tree', {
        tree,
        pageColors: extractPageColors(),
        title: document.title,
        url: window.location.href,
        viewport: { width: window.innerWidth, height: window.innerHeight },
      });
    } else if (msg.type === 'vs:select-selector') {
      try {
        const el = document.querySelector(msg.payload?.selector);
        if (el) selectElement(el, Boolean(msg.payload?.scroll));
      } catch {}
    } else if (msg.type === 'vs:apply-style') {
      const { selector, property, value } = msg.payload || {};
      try {
        const el = document.querySelector(selector);
        if (!el) return;
        let map = originalInlineStyles.get(el);
        if (!map) {
          map = {};
          originalInlineStyles.set(el, map);
        }
        if (!(property in map)) {
          map[property] = el.style[property] || '';
        }
        el.style[property] = value;
        refreshBoxes();
        if (el === selectedEl) {
          post('element:selected', serializeElement(el));
        }
      } catch {}
    } else if (msg.type === 'vs:apply-css-var') {
      const { name, value } = msg.payload || {};
      if (name && name.startsWith('--')) {
        document.documentElement.style.setProperty(name, value);
        if (selectedEl) post('element:selected', serializeElement(selectedEl));
      }
    } else if (msg.type === 'vs:apply-text') {
      const { selector, value } = msg.payload || {};
      try {
        const el = document.querySelector(selector);
        if (!el) return;
        if (!originalTexts.has(el)) originalTexts.set(el, (el.textContent || '').trim());
        el.textContent = value;
        refreshBoxes();
        if (el === selectedEl) post('element:selected', serializeElement(el));
      } catch {}
    } else if (msg.type === 'vs:toggle-visibility') {
      const { selector } = msg.payload || {};
      try {
        const el = document.querySelector(selector);
        if (!el) return;
        el.style.visibility = el.style.visibility === 'hidden' ? '' : 'hidden';
        refreshBoxes();
        const tree = buildDomTree(document.body);
        post('dom:tree', {
          tree,
          pageColors: extractPageColors(),
          title: document.title,
          url: window.location.href,
          viewport: { width: window.innerWidth, height: window.innerHeight },
        });
      } catch {}
    } else if (msg.type === 'vs:hide-overlays') {
      overlayRoot.style.display = msg.payload?.hidden ? 'none' : 'block';
    } else if (msg.type === 'vs:load-font') {
      const { id, family, cdnCssUrl, scope } = msg.payload || {};
      if (cdnCssUrl && !document.querySelector('link[data-vs-font="' + id + '"]')) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = cdnCssUrl;
        link.setAttribute('data-vs-font', id || family);
        document.head.appendChild(link);
      }
      if (family) {
        if (scope === 'selected' && selectedEl) {
          selectedEl.style.fontFamily = '"' + family + '", system-ui, sans-serif';
          post('element:selected', serializeElement(selectedEl));
        } else {
          let st = document.getElementById('vibestudio-live-font');
          if (!st) {
            st = document.createElement('style');
            st.id = 'vibestudio-live-font';
            st.setAttribute(OVERLAY_ATTR, 'true');
            document.head.appendChild(st);
          }
          st.textContent = 'html, body, h1, h2, h3, h4, p, button, a, input { font-family: "' + family + '", system-ui, sans-serif !important; }';
        }
      }
    } else if (msg.type === 'vs:apply-site-theme') {
      const { cssText } = msg.payload || {};
      let st = document.getElementById('vibestudio-live-theme');
      if (!cssText) {
        if (st) st.remove();
      } else {
        if (!st) {
          st = document.createElement('style');
          st.id = 'vibestudio-live-theme';
          st.setAttribute(OVERLAY_ATTR, 'true');
          document.head.appendChild(st);
        }
        st.textContent = cssText;
      }
      setTimeout(() => {
        post('dom:tree', {
          tree: buildDomTree(document.body),
          pageColors: extractPageColors(),
          title: document.title,
          url: window.location.href,
          viewport: { width: window.innerWidth, height: window.innerHeight },
        });
      }, 60);
    } else if (msg.type === 'vs:apply-effect') {
      const { styles } = msg.payload || {};
      if (selectedEl && styles && typeof styles === 'object') {
        for (const [k, v] of Object.entries(styles)) {
          selectedEl.style[k] = v;
        }
        refreshBoxes();
        post('element:selected', serializeElement(selectedEl));
      }
    }
  });

  function boot() {
    mountOverlay();
    post('bridge:ready', {
      title: document.title,
      url: window.location.href,
      pageColors: extractPageColors(),
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
`;
}
