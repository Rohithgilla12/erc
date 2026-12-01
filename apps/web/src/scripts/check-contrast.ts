import assert from 'node:assert'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const MIN_RATIO = 3

const frontend = join(import.meta.dirname, '..', 'app', '(frontend)')
const read = (...parts: string[]) =>
  readFileSync(join(frontend, ...parts), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

const inner = (css: string, from: number) => {
  const open = css.indexOf('{', from)
  assert.notEqual(open, -1, 'expected a block to open')
  let depth = 0
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1
    if (css[i] === '}') {
      depth -= 1
      if (depth === 0) return css.slice(open + 1, i)
    }
  }
  throw new Error('unterminated block')
}

const rule = (css: string, selector: string) => {
  const at = css.indexOf(selector)
  assert.notEqual(at, -1, `missing ${selector}`)
  return inner(css, at)
}

const hex = (vars: string, name: string) => {
  const found = vars.match(
    new RegExp(`(?:^|[;{\\s])${name}\\s*:\\s*(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})\\b`),
  )
  assert(found, `missing ${name}`)
  const digits = found[1].slice(1)
  return digits.length === 3 ? [...digits].map((d) => d + d).join('') : digits
}

const channel = (value: number) => {
  const c = value / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

const luminance = (value: string) => {
  const parts = value.match(/[0-9a-fA-F]{2}/g)
  assert(parts && parts.length === 3, `expected a hex color, got ${value}`)
  const [r, g, b] = parts.map((part) => Number.parseInt(part, 16))
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const styles = read('styles.css')
const root = rule(styles, ':root {')
const dark = rule(rule(styles, '@media (prefers-color-scheme: dark) {'), ':root {')
const print = rule(
  rule(read('plans', '_components', 'plans.css'), '@media print {'),
  ':root:root {',
)
const chipBorder = rule(read('races', '_components', 'races.css'), '.chip {').match(
  /border:\s*1px solid var\((--[\w-]+)\)/,
)
assert(chipBorder, '.chip must draw its boundary with a 1px solid var() border')

const pairs: readonly (readonly [string, string, string, string])[] = [
  ['light', root, chipBorder[1], '--color-surface'],
  ['light', root, chipBorder[1], '--color-bg'],
  ['dark', dark, chipBorder[1], '--color-surface'],
  ['dark', dark, chipBorder[1], '--color-bg'],
  ['print', print, '--color-border-strong', '--color-surface'],
]

let failed = 0
for (const [scheme, vars, fg, bg] of pairs) {
  const a = hex(vars, fg)
  const b = hex(vars, bg)
  const value = ratio(a, b)
  const ok = value >= MIN_RATIO
  if (!ok) failed += 1
  console.log(
    `${ok ? 'PASS' : 'FAIL'} ${scheme} ${fg} #${a} on ${bg} #${b} = ${value.toFixed(2)}:1`,
  )
}

if (failed > 0) {
  console.error(`${failed} of ${pairs.length} pairs under ${MIN_RATIO}:1`)
  process.exit(1)
}
console.log(`all ${pairs.length} pairs clear ${MIN_RATIO}:1`)
