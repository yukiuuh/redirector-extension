import { RE2JS, type Matcher } from 're2js'
import { buildRedirectRules, type RedirectSetting } from './RedirectSetting'

type CheckResult =
    | { status: 'invalid-url' | 'no-match' }
    | { status: 'unavailable'; source: string }
    | { status: 'match'; source: string; destination: string | null }

function parseUrl(input: string) {
    try {
        return new URL(input)
    } catch {
        return null
    }
}

function redirectDestination(url: string, matcher: Matcher, substitution: string) {
    // RE2 rewrites the first match and supports only escaped backslashes and digits.
    let valid = true
    const replacement = substitution.replace(/\\([\s\S]|$)/g, (_, token: string) => {
        if (token === '\\') return '\\'

        const group = Number(token)
        if (/^[0-9]$/.test(token) && group <= matcher.groupCount()) {
            return matcher.group(group) ?? ''
        }
        valid = false
        return ''
    })
    if (!valid) return null

    const rewritten = url.slice(0, matcher.start()) + replacement + url.slice(matcher.end())
    const destination = parseUrl(rewritten)?.href
    return destination && destination !== url ? destination : null
}

export function createRedirectChecker(settings: RedirectSetting[]) {
    const rules = buildRedirectRules(settings).map((rule, index) => {
        const { regexFilter, isUrlFilterCaseSensitive } = rule.condition
        const source = settings[index]!.source
        const substitution = rule.action.redirect.regexSubstitution
        try {
            const flags = isUrlFilterCaseSensitive ? 0 : RE2JS.CASE_INSENSITIVE
            // Chrome matches ASCII URLs. RE2's byte wildcard is a character wildcard here.
            const pattern = regexFilter.replace(/\\(?:Q[\s\S]*?(?:\\E|$)|[\s\S])/g, token =>
                token === '\\C' ? '[\\s\\S]' : token,
            )
            return { source, substitution, pattern: RE2JS.compile(pattern, flags) }
        } catch {
            return { source, substitution, pattern: null }
        }
    })

    return (input: string): CheckResult => {
        const url = parseUrl(input.trim())?.href
        if (!url) return { status: 'invalid-url' }

        for (const { source, substitution, pattern } of rules) {
            if (!pattern) return { status: 'unavailable', source }
            const matcher = pattern.matcher(url)
            if (matcher.find()) {
                return {
                    status: 'match',
                    source,
                    destination: redirectDestination(url, matcher, substitution),
                }
            }
        }
        return { status: 'no-match' }
    }
}
