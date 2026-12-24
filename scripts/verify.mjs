// Offline DSH entry-point checks. The host owns React rendering and animation frames.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

const root = new URL('../', import.meta.url)
const read = file => readFile(new URL(file, root), 'utf8')
const pkg = JSON.parse(await read('package.json'))
const entry = value => typeof value === 'string' ? value : value?.default

assert.equal(pkg.name, 'dsh-huaying')
assert.equal(pkg.dsh?.client?.platform, 'web')
assert.equal(pkg.dsh?.bundle?.patch, './cordis.patch.yml')
const patch = await read(pkg.dsh.bundle.patch)
assert.match(patch, /^\s*-\s*insert\s*:/m)
assert.match(patch, /^\s*(?:-\s*)?name:\s*['"]?dsh-huaying['"]?\s*$/m)
const host = await import(new URL(entry(pkg.exports?.['.']) ?? pkg.main, root))
assert.equal(typeof host.apply, 'function')

const path = entry(pkg.exports?.['./client'])
assert.equal(path, './lib/client.js')
const code = await read(path)
// Guard against accidentally reintroducing network calls or demo keyboard shortcuts.
assert.doesNotMatch(code, /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\s*\(/)
assert.doesNotMatch(code, /\b(?:addEventListener\s*\(\s*['"`]key(?:down|up|press)['"`]|onkey(?:down|up|press)\s*=)/i)

const registrations = []
const sections = []
const effects = []
const storage = new Map()
const preferences = () => JSON.parse(storage.get('dsh-huaying.preferences.v1'))
const themeWrites = []
const themeListeners = new Set()
let preference = 'system'
const listeners = { addEventListener() {}, removeEventListener() {} }
const element = () => ({
  ...listeners, dataset: {}, style: { setProperty() {}, removeProperty() {} },
  append() {}, appendChild() {}, prepend() {}, remove() {}, setAttribute() {},
  removeAttribute() {}, hasAttribute: () => false, getAttribute: () => null,
  getContext: () => ({}),
})
const env = {
  ...listeners, console, innerWidth: 1200, innerHeight: 800, devicePixelRatio: 1,
  document: {
    ...listeners, body: element(), head: element(), documentElement: element(),
    createElement: element, getElementById: () => null, querySelector: () => null,
    hidden: false, visibilityState: 'visible',
  },
  navigator: { language: 'zh-CN' },
  localStorage: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: key => storage.delete(key),
  },
  matchMedia: () => ({ ...listeners, matches: false }),
  requestAnimationFrame: () => 1, cancelAnimationFrame() {},
  setTimeout: () => 1, clearTimeout() {}, performance: { now: () => 0 },
  __ModuleLoader__: { load: registration => registrations.push(registration) },
}
env.window = env
vm.runInNewContext(code, env, { filename: path, timeout: 2000 })
assert.equal(registrations.length, 1)
const [module] = registrations
assert.equal(module.id, pkg.name)
assert.equal(typeof module.factory, 'function')
const unmount = []
const client = module.factory(id => {
  assert.equal(id, 'react', 'Unexpected browser dependency')
  return {
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children: children.flat() }),
    useSyncExternalStore(subscribe, snapshot) {
      unmount.push(subscribe(() => {}))
      return snapshot()
    },
  }
})
assert.equal(typeof client.apply, 'function')
assert.deepEqual([...client.inject].sort(), ['slots', 'theme'])
await client.apply({
  effect(fn) { effects.push(fn) },
  theme: {
    getTheme: () => ({ preference }),
    setTheme(value) {
      themeWrites.push(value)
      preference = value
      themeListeners.forEach(fn => fn())
    },
  },
  on(event, fn) {
    assert.equal(event, 'theme/change')
    themeListeners.add(fn)
    return () => themeListeners.delete(fn)
  },
  slots: {
    inject(name, fn) { assert.equal(name, 'settings.section'); return fn() },
    register(spec, component) { sections.push({ spec, component }); return () => {} },
  },
})
assert.ok(effects.length, 'Expected a managed client effect')
const cleanups = effects.map(mount => mount())
assert.ok(cleanups.every(cb => typeof cb === 'function'))
assert.equal(sections.length, 1)
assert.equal(sections[0].spec.name, 'settings.section')
assert.equal(sections[0].spec.id, pkg.name)
assert.equal(typeof sections[0].component, 'function')

// Render a tiny element tree so tests drive the real panel callbacks.
function render() {
  for (const dispose of unmount.splice(0).reverse()) dispose?.()
  return sections[0].component()
}
const text = node => typeof node === 'string' ? node : node?.children?.map(text).join('') ?? ''
const nodes = node => node?.type ? [node, ...node.children.flatMap(nodes)] : []
function button(tree, label) {
  const item = nodes(tree).find(n => n.type === 'button' &&
    (text(n).trim() === label || n.props['aria-label'] === label))
  assert.ok(item, 'Missing button: ' + label)
  assert.ok(!item.props.disabled, 'Disabled button: ' + label)
  return item.props
}
// The motion picker may also have a “跟随系统” button. Scope it to the theme row.
function themeRow(panel) {
  const row = nodes(panel).filter(n => text(n).includes('深色') && text(n).includes('浅色')).at(-1)
  assert.ok(row, 'Missing theme control')
  return row
}
let panel = render()
assert.deepEqual(themeWrites, [], 'Opening settings changed the DSH theme')
assert.equal(themeListeners.size, 1, 'Settings must follow external theme changes')
assert.equal(button(themeRow(panel), '跟随系统')['aria-pressed'], true)
for (const [label, value] of [['浅色', 'light'], ['跟随系统', 'system'], ['深色', 'dark']]) {
  const previous = themeWrites.length
  await button(themeRow(panel), label).onClick()
  panel = render()
  assert.deepEqual(themeWrites.slice(previous), [value])
  assert.equal(button(themeRow(panel), label)['aria-pressed'], true)
}
await button(panel, '藤紫').onClick()
assert.equal(preferences().palette, 'lilac')
panel = render()
assert.equal(button(panel, '藤紫')['aria-pressed'], true)
await button(panel, '重置壁纸').onClick()
assert.equal(preferences().palette, 'blue')
panel = render()
assert.deepEqual(themeWrites, ['light', 'system', 'dark'], 'Wallpaper controls wrote to the DSH theme')
assert.equal(button(themeRow(panel), '深色')['aria-pressed'], true)
for (const dispose of unmount.splice(0).reverse()) dispose?.()
assert.equal(themeListeners.size, 0)
for (const dispose of cleanups.reverse()) dispose()
console.log('Huaying entry points, theme controls, palette storage and reset checks passed.')
