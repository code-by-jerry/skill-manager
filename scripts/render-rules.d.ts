export function renderRulesFromTemplate(
  template: string,
  rawEmails: string | string[],
): { rendered: string; emails: string[] }
export function normalizeAllowedEmails(rawList: string | string[]): string[]
export function parseEnvValue(envContent: string, key: string): string
