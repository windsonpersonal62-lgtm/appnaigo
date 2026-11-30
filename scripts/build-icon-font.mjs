#!/usr/bin/env node
/**
 * Regenera public/fonts/material-symbols-outlined.woff2 só com os ícones usados no app.
 *
 * Varre src/ atrás de palavras que são nomes válidos de Material Symbols e pede ao Google Fonts o
 * recorte com `icon_names`. Rodar sempre que usar um ícone novo:  npm run icons
 * (sem isso o ícone novo aparece invisível — ver globals.css).
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const CODEPOINTS =
  'https://raw.githubusercontent.com/google/material-design-icons/master/variablefont/MaterialSymbolsOutlined%5BFILL%2CGRAD%2Copsz%2Cwght%5D.codepoints'
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'

const valid = new Set((await (await fetch(CODEPOINTS)).text()).split('\n').map((l) => l.split(' ')[0]).filter(Boolean))

const used = new Set()
;(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.(tsx?|css)$/.test(name) && !/\.test\./.test(name)) {
      for (const w of readFileSync(p, 'utf8').match(/\b[a-z][a-z0-9_]{1,40}\b/g) ?? []) if (valid.has(w)) used.add(w)
    }
  }
})('src')

const names = [...used].sort()
const css = await (
  await fetch(
    `https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,400,0..1,0&icon_names=${names.join(',')}&display=block`,
    { headers: { 'User-Agent': UA } },
  )
).text()
const url = css.match(/https:\/\/fonts\.gstatic\.com\/[^)]+/)?.[0]
if (!url) throw new Error('Google Fonts não devolveu a URL da fonte:\n' + css.slice(0, 300))
const font = Buffer.from(await (await fetch(url)).arrayBuffer())
writeFileSync('public/fonts/material-symbols-outlined.woff2', font)
console.log(`${names.length} ícones, ${Math.round(font.length / 1024)} KB`)
