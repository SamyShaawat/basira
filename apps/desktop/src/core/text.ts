import { MAX_TEXT } from './limits'

// Single-valued Specific Character Sets (0008,0005) that are decoded. Code extensions
// (ISO 2022) and all other sets keep their ASCII part only.
const sets: Record<string, string> = {
  'ISO_IR 100': 'latin1',
  'ISO_IR 192': 'utf-8',
  'ISO_IR 144': 'iso-8859-5',
  'ISO_IR 127': 'iso-8859-6',
}

export function decode(bytes: Uint8Array, charset: string): string {
  const set = sets[charset]
  // TextDecoder reads 'latin1' as windows-1252; Latin-1 maps each byte to its code point.
  if (set && set !== 'latin1') return new TextDecoder(set).decode(bytes)
  const limit = set === 'latin1' ? 0xff : 0x7f
  return Array.from(bytes, (byte) => (byte > limit ? '\uFFFD' : String.fromCharCode(byte))).join('')
}

/** Text of a file made fit to show: no control or direction characters, bounded length. */
export function clean(text: string): string {
  const plain = text.replace(/[\p{Cc}\u2028\u2029\u202a-\u202e\u2066-\u2069]+/gu, ' ').trim()
  return plain.length > MAX_TEXT ? [...plain].slice(0, MAX_TEXT).join('') : plain
}
