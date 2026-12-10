import { describe, it, expect } from 'vitest'
import { randomBytes } from 'node:crypto'
import { encryptJson, decryptJson } from './crypto'

const key = randomBytes(32)

describe('encryptJson/decryptJson', () => {
  it('roundtrips a value', () => {
    const value = { hello: 'world', count: 1, nested: { ok: true } }
    const blob = encryptJson(value, key)
    const out = decryptJson<typeof value>(blob, key)
    expect(out).toEqual(value)
  })

  it('produces different ivs and ciphertexts for the same value', () => {
    const value = { a: 1 }
    const blob1 = encryptJson(value, key)
    const blob2 = encryptJson(value, key)
    expect(blob1.iv).not.toBe(blob2.iv)
    expect(blob1.ciphertext).not.toBe(blob2.ciphertext)
  })

  it('throws when ciphertext is tampered', () => {
    const blob = encryptJson({ secret: 123 }, key)
    const raw = Buffer.from(blob.ciphertext, 'base64')
    raw[0] ^= 0xff
    const tampered = { ...blob, ciphertext: raw.toString('base64') }
    expect(() => decryptJson(tampered, key)).toThrow()
  })

  it('throws when wrong key is used', () => {
    const blob = encryptJson({ secret: 123 }, key)
    const wrongKey = randomBytes(32)
    expect(() => decryptJson(blob, wrongKey)).toThrow()
  })
})
