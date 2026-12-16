import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'

const bundle = await readFile(new URL('../dist/client.js', import.meta.url), 'utf8')

test('client exposes its stylesheet only through the <style> element', () => {
  let registration
  const nativeCSS = Object.freeze({ supports: () => true })
  const sources = []
  const document = {
    createElement(tag) {
      assert.equal(tag, 'style')
      return {
        dataset: {},
        textContent: '',
        remove() {},
      }
    },
    head: {
      appendChild(element) {
        sources.push(element)
      },
    },
  }
  const ctx = {
    locale: { bind: () => () => '', register: () => () => {} },
    slots: { inject() {}, register() {} },
    effect(effect) {
      return effect()
    },
  }
  // The bundle and the host's menu module share window.CSS in a browser. Use an
  // isolated global with its own CSS binding, not Node's named-property proxy.
  const browser = vm.createContext({
    CSS: nativeCSS,
    document,
    __ModuleLoader__: {
      load(entry) {
        registration = entry
      },
    },
  })
  browser.window = browser
  vm.runInContext(bundle, browser)

  assert.equal(registration.id, 'dsh-delete-archived-session')
  assert.equal(browser.CSS, nativeCSS, 'loading the bundle must preserve the native CSS namespace')
  const plugin = registration.factory((id) => {
    assert.ok(['react', '@deepseek-ai/dsh-client-ui-primitives'].includes(id), `unexpected dependency: ${id}`)
    return {}
  })
  plugin.apply(ctx)

  assert.equal(sources.length, 1, 'activation should install the stylesheet once')
  assert.equal(sources[0].dataset.plugin, 'dsh-delete-archived-session')
  assert.equal(sources[0].dataset.pluginCss, 'dsh-delete-archived-session/row-action.css')
  assert.match(sources[0].textContent, /^\.adsd_rowButton\{/)
  assert.equal(browser.CSS, nativeCSS, 'activation must preserve the native CSS namespace')
  assert.equal(typeof browser.CSS.supports, 'function')
})
