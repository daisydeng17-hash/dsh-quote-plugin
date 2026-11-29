/**
 * Smoke test for the quote/annotation bundle: proves the file registers itself
 * in the module loader, resolves only platform modules, wires the three
 * contributions, and round-trips the annotation payload format.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const here = dirname(fileURLToPath(import.meta.url))
const bundle = readFileSync(join(here, '..', 'lib', 'client.js'), 'utf8')

/** Minimal React stand-in: the bundle must not call hooks at load time. */
const React = {
  createElement: (type, props, ...children) => ({ type, props, children }),
  Fragment: Symbol('Fragment'),
  useState: () => [null, () => {}],
  useEffect: () => {},
  useCallback: (fn) => fn,
  useRef: () => ({ current: null }),
  useSyncExternalStore: (_subscribe, snapshot) => snapshot(),
}

const created = []
const documentStub = {
  head: { appendChild: (node) => created.push(node) },
  body: {},
  createElement: () => {
    const node = { attributes: {}, textContent: '', remove() { this.removed = true } }
    node.setAttribute = (name, value) => { node.attributes[name] = value }
    return node
  },
}

let registration = null
const windowStub = {
  __ModuleLoader__: {
    load(spec) {
      registration = spec
    },
  },
  getSelection: () => null,
  localStorage: { getItem: () => null, setItem: () => {} },
  requestAnimationFrame: () => 1,
  cancelAnimationFrame: () => {},
  clearTimeout: () => {},
  setTimeout: () => 1,
  setInterval: () => 1,
  clearInterval: () => {},
  innerWidth: 1280,
  innerHeight: 800,
  addEventListener() {},
  removeEventListener() {},
}

globalThis.window = windowStub
globalThis.document = documentStub

// Execute the bundle registration.
new Function('window', 'document', bundle)(windowStub, documentStub)

assert.ok(registration, 'bundle must call window.__ModuleLoader__.load')
assert.equal(registration.id, 'dsh-quote-plugin', 'loader id must equal the package name')
assert.equal(typeof registration.factory, 'function')

const required = []
const moduleExports = registration.factory((name) => {
  required.push(name)
  if (name === 'react') return React
  if (name === 'react-dom') return { createPortal: () => null }
  throw new Error(`unexpected module request: ${name}`)
})

assert.deepEqual(required.sort(), ['react', 'react-dom'], 'only platform modules are required')
assert.deepEqual(moduleExports.inject, ['slots', 'uiConversation'])
assert.equal(typeof moduleExports.apply, 'function')

const { formatPayload, parseItems, parseBlock, oneLine, truncate, draftQuote, annotationRule, clipQuote } = moduleExports.__test

assert.equal(oneLine('a\nb  \n\nc'), 'a / b / c')
assert.equal(oneLine('标记\t中间插入\t说明'), '标记 中间插入 说明', 'tabs from copied tables collapse to spaces')
assert.equal(oneLine('全角\u3000空格'), '全角 空格')
assert.equal(oneLine('结尾带换行\n'), '结尾带换行', 'no trailing separator from a final newline')
assert.equal(oneLine('\n开头带换行'), '开头带换行')
assert.equal(truncate('一二三四五六七八九十十一十二'), '一二三四五六七八九十十一…')
assert.equal(truncate('短句'), '短句')

const payload = formatPayload([
  { quote: '我在当前对话里看不到独立会话记录', comment: '333' },
  { quote: 'Autoclaw 刚才\n说了什么', comment: '' },
])
assert.equal(payload, [
  ':::annotation',
  '[1] 我在当前对话里看不到独立会话记录 ⇢ 333',
  '[2] Autoclaw 刚才 / 说了什么',
  ':::',
].join('\n'))

const parsed = parseItems(payload.slice(':::annotation\n'.length, payload.length - 4))
assert.equal(parsed.length, 2)
assert.equal(parsed[0].quote, '我在当前对话里看不到独立会话记录')
assert.equal(parsed[0].comment, '333')
assert.equal(parsed[1].quote, 'Autoclaw 刚才 / 说了什么')
assert.equal(parsed[1].comment, '')

// Blocks sent before the compact format still collapse.
const legacy = parseItems('[1] 所选文本：旧格式\n评论：老评论')
assert.equal(legacy.length, 1)
assert.equal(legacy[0].quote, '旧格式')
assert.equal(legacy[0].comment, '老评论')

const text = '正文\n\n' + payload
const block = parseBlock(text, 0)
assert.ok(block, 'block is found')
assert.equal(text.slice(block.start, block.end), payload)
assert.equal(block.items.length, 2)

assert.equal(parseBlock('没有块', 0), undefined, 'missing block yields nothing')
assert.equal(parseBlock(':::annotation\n[1] x ⇢ y', 0), undefined, 'unterminated block yields nothing')

const ruleNode = annotationRule.match(text, 0)
assert.equal(ruleNode.id, 'annotation')
assert.deepEqual(Object.keys(ruleNode.data.items[0]).sort(), ['comment', 'n', 'quote'])

const fallback = draftQuote({ quote: 'a\nb', comment: '看法' })
assert.equal(fallback, '> a\n> b\n> ⇢ 看法\n\n')

// Quote clipping: short quotes are untouched, long ones keep head + marker + tail.
assert.equal(clipQuote('短引用', 'block', true), '短引用')
const longQuote = 'A'.repeat(300)
const clippedBlock = clipQuote(longQuote, 'block', true)
assert.match(clippedBlock, /^A{160} …\[中略 100 字\]… A{40}$/, 'block quotes clip at 200 with 40-char tail')
assert.equal(clipQuote('B'.repeat(300), 'selection', true), 'B'.repeat(300), 'selection quotes under 400 stay whole')
const clippedSelection = clipQuote('C'.repeat(500), 'selection', true)
assert.match(clippedSelection, /^C{360} …\[中略 100 字\]… C{40}$/)
assert.equal(clipQuote(longQuote, 'block', false), longQuote, 'clipping can be turned off')
const clippedPayload = formatPayload([{ quote: longQuote, comment: '看到了', kind: 'block' }], { truncate: true })
assert.match(clippedPayload, /\[1\] A{160} …\[中略 100 字\]… A{40} ⇢ 看到了/)

// Drive apply() against a fake cordis scope.
const disposers = []
const slotNames = []
const registrations = []
const rules = []
const scope = {
  effect: (fn) => {
    const dispose = fn()
    if (typeof dispose === 'function') disposers.push(dispose)
  },
  slots: {
    inject: (name, register) => {
      slotNames.push(name)
      return register()
    },
    register: (descriptor, component) => {
      registrations.push({ descriptor, component })
      return () => {}
    },
  },
  uiConversation: {
    userText: {
      register: (rule) => {
        rules.push(rule)
        return () => {}
      },
    },
  },
}
const ctx = {
  inject: (deps, callback) => {
    assert.deepEqual(deps, ['slots', 'uiConversation'])
    return callback(scope)
  },
}

const dispose = moduleExports.apply(ctx)
assert.equal(typeof dispose, 'function', 'apply returns a disposer')
assert.deepEqual(slotNames.sort(), ['conversation.input.overlay', 'conversation.user.text.node'])
assert.equal(rules.length, 1, 'one text rule registered')
assert.equal(rules[0].id, 'annotation')

const overlay = registrations.find((entry) => entry.descriptor.name === 'conversation.input.overlay')
assert.ok(overlay, 'composer overlay entry registered')
assert.equal(overlay.descriptor.id, 'quote', 'list slot requires an id')

const node = registrations.find((entry) => entry.descriptor.name === 'conversation.user.text.node')
assert.ok(node, 'user text renderer registered')
assert.equal(node.descriptor.key, 'annotation', 'keyed slot requires the rule key')

assert.equal(created.length, 1, 'stylesheet injected once')
assert.match(created[0].textContent, /\.dsq-chip/, 'stylesheet carries the chip styles')

dispose()
for (const off of disposers) off()
assert.equal(created[0].removed, true, 'dispose removes the stylesheet')
assert.ok(overlay.component, 'overlay entry has a component')
assert.ok(node.component, 'renderer entry has a component')

// Execute the composer entry's render body with one pending annotation. This is
// the path that silently unmounts the whole control when it throws, so keep it
// covered by the harness.
windowStub.localStorage.getItem = (key) =>
  key === 'dsh-quote:v1:s1'
    ? JSON.stringify([{ id: 'a1', quote: '问一下这一段', comment: '改这里', kind: 'selection' }])
    : null
const inputActions = {
  insertText: () => true,
  captureInsertion: () => ({ start: 0, end: 0, draftRev: 0 }),
  submit: () => {},
}
const composerVNode = overlay.component({ sessionId: 's1', inputActions })
assert.ok(composerVNode, 'composer entry renders with a pending annotation')
assert.equal(typeof composerVNode, 'object')

// The sent-message card renderer must also survive a render call.
const cardVNode = node.component({
  node: { data: { items: [{ n: 1, quote: '问一下这一段', comment: '改这里' }] } },
  raw: ':::annotation\n[1] 问一下这一段 ⇢ 改这里\n:::',
})
assert.ok(cardVNode, 'sent card renders')

console.log('smoke test ok')
