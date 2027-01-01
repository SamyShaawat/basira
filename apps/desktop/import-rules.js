// Folder boundaries inside src. Imports are relative (no path aliases), so resolving them is enough.
import { builtinModules } from 'node:module'
import { dirname, join, relative, resolve, sep } from 'node:path'

const src = join(import.meta.dirname, 'src')
const builtins = new Set(builtinModules)
// Node's own networking would bypass the sessions' request filters.
const networking = new Set(['http', 'https', 'http2', 'net', 'tls', 'dgram', 'dns', 'undici'])

/** src/renderer/features/a/x.ts -> ['renderer', 'features', 'a', 'x.ts'] */
const parts = (path) => relative(src, path).split(sep)
const feature = ([part, folder, name]) =>
  part === 'renderer' && folder === 'features' ? name : undefined

function violation(file, specifier) {
  const from = parts(file)
  const pure = from[0] === 'core' || from[0] === 'shared'
  if (!specifier.startsWith('.')) {
    // The sign-in answer of the browser is taken by a listener on 127.0.0.1, which sends nothing.
    const listener = specifier === 'node:http' && from.join('/') === 'main/callback.ts'
    if (!listener && networking.has(specifier.replace(/^node:/, '').split('/')[0]))
      return `${specifier} bypasses the network lock: use an Electron session`
    const external =
      specifier.startsWith('node:') ||
      builtins.has(specifier.split('/')[0]) ||
      /^electron($|\/)/.test(specifier)
    return pure && external ? `${from[0]} must not import electron or node modules` : null
  }

  const to = parts(resolve(dirname(file), specifier))
  if (pure && to[0] !== 'core' && to[0] !== 'shared')
    return `${from[0]} must not import ${to[0]}`
  if (from[0] === 'indexer' && !['indexer', 'core', 'shared'].includes(to[0]))
    return `indexer must not import ${to[0]}`
  if (from[0] === 'preload' && ['main', 'renderer', 'indexer'].includes(to[0]))
    return `preload must not import ${to[0]}`
  if (from[0] === 'renderer' && ['main', 'preload', 'indexer'].includes(to[0]))
    return `renderer must not import ${to[0]}`
  if (from[0] === 'main' && to[0] === 'renderer') return 'main must not import renderer'

  // Another feature is reachable only through its index.
  const target = feature(to)
  const own = feature(from)
  const isEntry = to.length === 3 || (to.length === 4 && /^index(\.[jt]sx?)?$/.test(to[3]))
  if (own && target && own !== target && !isEntry)
    return `feature "${own}" must not import internals of feature "${target}"`
  return null
}

export default {
  meta: { type: 'problem', schema: [], messages: { boundary: '{{reason}}' } },
  create(context) {
    function check(node) {
      // source: import/export/import(); argument.literal or argument: TS import() types.
      const source = node.source ?? node.argument?.literal ?? node.argument ?? node.arguments?.[0]
      if (typeof source?.value !== 'string') return
      const reason = violation(context.filename, source.value)
      if (reason) context.report({ node, messageId: 'boundary', data: { reason } })
    }
    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
      TSImportType: check,
      'CallExpression[callee.name="require"]': check,
    }
  },
}
