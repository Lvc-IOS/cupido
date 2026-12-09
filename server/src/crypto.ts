import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 12
const TAG_LENGTH = 16

export interface EncryptedBlob {
  ciphertext: string
  iv: string
}

export function encryptJson(value: unknown, key: Buffer): EncryptedBlob {
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGORITHM, key, iv)
  const payload = Buffer.from(JSON.stringify(value), 'utf8')
  const encrypted = Buffer.concat([cipher.update(payload), cipher.final()])
  const tag = cipher.getAuthTag()
  const combined = Buffer.concat([encrypted, tag])
  return {
    ciphertext: combined.toString('base64'),
    iv: iv.toString('base64'),
  }
}

export function decryptJson<T>(blob: EncryptedBlob, key: Buffer): T {
  const iv = Buffer.from(blob.iv, 'base64')
  const data = Buffer.from(blob.ciphertext, 'base64')

  if (iv.length !== IV_LENGTH || data.length < TAG_LENGTH) {
    throw new Error('invalid encrypted payload')
  }

  const encrypted = data.subarray(0, data.length - TAG_LENGTH)
  const tag = data.subarray(data.length - TAG_LENGTH)

  const decipher = createDecipheriv(ALGORITHM, key, iv)
  decipher.setAuthTag(tag)
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()])
  return JSON.parse(decrypted.toString('utf8')) as T
}
