import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const envPath = path.join(rootDir, '.env.local')
const rulesTemplatePath = path.join(rootDir, 'firestore.rules')
const rulesPublishPath = path.join(rootDir, 'firestore.rules.publish')

export function parseEnvValue(envContent, key) {
  const lines = envContent.split(/\r?\n/)
  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eqIndex = line.indexOf('=')
    if (eqIndex <= 0) continue
    const k = line.slice(0, eqIndex).trim()
    if (k !== key) continue
    let val = line.slice(eqIndex + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1).trim()
    }
    return val
  }
  return ''
}

export function normalizeAllowedEmails(rawList) {
  const entries = Array.isArray(rawList) ? rawList : String(rawList ?? '').split(',')
  const emails = [
    ...new Set(
      entries
        .map((entry) => String(entry).trim().toLowerCase())
        .filter(Boolean),
    ),
  ]

  if (emails.length === 0) {
    throw new Error('VITE_ALLOWED_EMAILS is empty. Add at least one Google email before rendering rules.')
  }

  for (const email of emails) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error(`Invalid email in VITE_ALLOWED_EMAILS: "${email}"`)
    }
  }

  return emails
}

export function renderRulesFromTemplate(template, rawEmails) {
  const emails = normalizeAllowedEmails(rawEmails)
  const fullUsersPattern = /function fullUsers\(\)\s*\{\s*return\s*\[[^\]]*\];\s*\}/m

  if (!fullUsersPattern.test(template)) {
    throw new Error('Could not find `function fullUsers() { return [...]; }` inside firestore.rules.')
  }

  const escapedList = emails.map((email) => `'${email.replace(/'/g, "\\'")}'`).join(', ')
  const rendered = template.replace(
    fullUsersPattern,
    `function fullUsers() {\n      return [${escapedList}];\n    }`,
  )

  return { rendered, emails }
}

const isCliEntry =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href

if (isCliEntry) {
  let rawAllowed = ''
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8')
    rawAllowed = parseEnvValue(envContent, 'VITE_ALLOWED_EMAILS')
  } else if (process.env.VITE_ALLOWED_EMAILS) {
    rawAllowed = process.env.VITE_ALLOWED_EMAILS
  } else {
    console.error('Missing .env.local (and VITE_ALLOWED_EMAILS is not set in environment).')
    process.exit(1)
  }

  try {
    const template = fs.readFileSync(rulesTemplatePath, 'utf8')
    const { rendered, emails } = renderRulesFromTemplate(template, rawAllowed)
    fs.writeFileSync(rulesPublishPath, rendered, 'utf8')
    console.log(
      `Rendered firestore.rules.publish with ${emails.length} allow-listed email(s): ${emails.join(', ')}`,
    )
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  }
}
