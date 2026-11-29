import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const envPath = path.join(rootDir, '.env.local')
const rulesTemplatePath = path.join(rootDir, 'firestore.rules')
const rulesPublishPath = path.join(rootDir, 'firestore.rules.publish')

function parseEnvValue(envContent, key) {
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

const emails = [
  ...new Set(
    rawAllowed
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean),
  ),
]

if (emails.length === 0) {
  console.error('VITE_ALLOWED_EMAILS is empty. Add at least one Google email before rendering rules.')
  process.exit(1)
}

for (const email of emails) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error(`Invalid email in VITE_ALLOWED_EMAILS: "${email}"`)
    process.exit(1)
  }
}

const template = fs.readFileSync(rulesTemplatePath, 'utf8')
const fullUsersPattern = /function fullUsers\(\)\s*\{\s*return\s*\[[^\]]*\];\s*\}/m

if (!fullUsersPattern.test(template)) {
  console.error('Could not find `function fullUsers() { return [...]; }` inside firestore.rules.')
  process.exit(1)
}

const escapedList = emails.map((email) => `'${email.replace(/'/g, "\\'")}'`).join(', ')
const rendered = template.replace(
  fullUsersPattern,
  `function fullUsers() {\n      return [${escapedList}];\n    }`,
)

fs.writeFileSync(rulesPublishPath, rendered, 'utf8')
console.log(`Rendered firestore.rules.publish with ${emails.length} allow-listed email(s): ${emails.join(', ')}`)
