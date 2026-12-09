import { Buffer } from 'node:buffer'

const missing: string[] = []

function required(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) missing.push(name)
  return value ?? ''
}

function parsePort(raw: string): number {
  const n = Number(raw)
  if (!Number.isInteger(n) || n <= 0) throw new Error('PORT must be a positive integer')
  return n
}

function parseNightlyHour(raw: string): number {
  const n = Number(raw)
  if (!Number.isInteger(n) || n < 0 || n > 23) {
    throw new Error('NIGHTLY_HOUR must be an integer between 0 and 23')
  }
  return n
}

function parseSessionKey(raw: string): Buffer {
  const key = Buffer.from(raw, 'base64')
  if (key.length !== 32) {
    throw new Error('SESSION_ENC_KEY must be base64-encoded 32 bytes')
  }
  return key
}

function parseAllowedOrigins(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

const port = parsePort(process.env.PORT ?? '8787')
const supabaseUrl = required('SUPABASE_URL')
const supabaseServiceRoleKey = required('SUPABASE_SERVICE_ROLE_KEY')
const sessionKeyRaw = required('SESSION_ENC_KEY')
const deepseekApiKey = required('DEEPSEEK_API_KEY')

if (missing.length > 0) {
  throw new Error(`Missing required environment variables: ${missing.join(', ')}`)
}

const sessionKey = parseSessionKey(sessionKeyRaw)
const deepseekModel = process.env.DEEPSEEK_MODEL?.trim() || 'deepseek-chat'
const allowedOrigins = parseAllowedOrigins(process.env.ALLOWED_ORIGINS ?? '')
const telegramApiId = process.env.TELEGRAM_API_ID?.trim() || undefined
const telegramApiHash = process.env.TELEGRAM_API_HASH?.trim() || undefined
const enableWhatsapp = (process.env.ENABLE_WHATSAPP ?? 'false') === 'true'
const nightlyHour = parseNightlyHour(process.env.NIGHTLY_HOUR ?? '3')
const tz = process.env.TZ ?? 'Europe/Rome'

export const config = {
  port,
  supabaseUrl,
  supabaseServiceRoleKey,
  sessionKey,
  deepseekApiKey,
  deepseekModel,
  allowedOrigins,
  telegramApiId,
  telegramApiHash,
  enableWhatsapp,
  nightlyHour,
  tz,
}

export const isTelegramEnabled = Boolean(telegramApiId && telegramApiHash)
export const isWhatsappEnabled = enableWhatsapp
