import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

export function windowsProxy(settings: string): string | undefined {
  if (!/^\s*ProxyEnable\s+REG_DWORD\s+0x1\s*$/im.test(settings)) return
  const rules = /^\s*ProxyServer\s+REG_SZ[ \t]+(.+)$/im.exec(settings)?.[1]?.trim()
  if (!rules) throw new Error('Missing Windows manual proxy address')
  if (!rules.includes('=')) return rules
  const rule = rules.split(';').map((part) => part.trim()).find((part) => /^https\s*=/i.test(part))
  if (!rule) return
  const value = rule.slice(rule.indexOf('=') + 1).trim()
  if (!value) throw new Error('Missing Windows HTTPS proxy address')
  return value
}

function manualProxy(): string | undefined {
  if (process.platform !== 'win32') return
  try {
    const reg = join(process.env['SystemRoot']!, 'System32', 'reg.exe')
    const key = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings'
    return windowsProxy(execFileSync(reg, ['query', key], {
      encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], timeout: 3000,
    }))
  } catch {
    throw new Error('Cannot read Windows manual proxy settings')
  }
}

export function fixedProxy(env: NodeJS.ProcessEnv): string | undefined {
  const value = env['HTTPS_PROXY'] ?? env['https_proxy'] ?? manualProxy()
  if (!value) return
  const address = value.includes('://') ? value : `http://${value}`
  const url = URL.canParse(address) ? new URL(address) : undefined
  if (
    !url ||
    !['http:', 'https:'].includes(url.protocol) ||
    /[,;=]/.test(url.hostname) ||
      !/^https?:\/\/[^/?#@\\\s,;=]+\/?$/i.test(address)
  ) {
    throw new Error(
      'HTTPS_PROXY (or the Windows proxy setting) must be one http or https address without credentials',
    )
  }
  return url.origin
}
