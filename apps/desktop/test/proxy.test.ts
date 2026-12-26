import { expect, test } from 'vitest'
import { fixedProxy, windowsProxy } from '../src/main/proxy'

test('only enabled Windows manual HTTPS proxy settings apply', () => {
  const enabled = '    ProxyEnable    REG_DWORD    0x1\r\n    ProxyServer    REG_SZ    '
  expect(windowsProxy(enabled + 'proxy.test:8080')).toBe('proxy.test:8080')
  expect(windowsProxy(enabled + 'http=a:80;https=b:81')).toBe('b:81')
  expect(windowsProxy(enabled + 'http=a:80')).toBeUndefined()
  expect(windowsProxy('    ProxyEnable    REG_DWORD    0x0')).toBeUndefined()
  expect(windowsProxy('    AutoConfigURL    REG_SZ    http://proxy.test')).toBeUndefined()
  expect(() => windowsProxy(enabled)).toThrow()
  expect(() => windowsProxy(enabled + 'https=')).toThrow()
})

test('a fixed proxy is one HTTP or HTTPS origin', () => {
  expect(fixedProxy({ HTTPS_PROXY: 'proxy.test:8080' })).toBe('http://proxy.test:8080')
  expect(fixedProxy({ https_proxy: 'https://proxy.test/' })).toBe('https://proxy.test')
  expect(fixedProxy({ HTTPS_PROXY: '' })).toBeUndefined()
  for (const value of ['http://u:p@proxy.test', 'socks://a', 'a;direct://', 'a/proxy.pac', 'a,b', 'a%2cb', 'a%3bb', 'a%3db']) {
    expect(() => fixedProxy({ HTTPS_PROXY: value })).toThrow('HTTPS_PROXY')
  }
})
