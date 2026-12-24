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
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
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
const client = module.factory(id => {
  assert.equal(id, 'react', 'Unexpected browser dependency')
  return { createElement: (type, props) => ({ type, props }) }
})
assert.equal(typeof client.apply, 'function')
await client.apply({
  effect(fn) { effects.push(fn) },
  slots: {
    inject(name, fn) { assert.equal(name, 'settings.section'); return fn() },
    register(spec, component) { sections.push({ spec, component }); return () => {} },
  },
})
assert.ok(effects.length, 'Expected a managed client effect')
const cleanups=effects.map(mount=>mount())
assert.ok(cleanups.every(cb=>typeof cb==='function'))
for(const dispose of cleanups.reverse()) dispose()
assert.equal(sections.length, 1)
assert.equal(sections[0].spec.name, 'settings.section')
assert.equal(sections[0].spec.id, pkg.name)
assert.equal(typeof sections[0].component, 'function')
console.log('Huaying host, browser module and settings registration checks passed.')
