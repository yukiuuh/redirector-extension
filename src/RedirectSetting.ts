import type { Browser } from 'wxt/browser'
import { storage } from 'wxt/utils/storage'
import { regexUrlFilter } from './utils'
const REDIRECT_SETTING_KEY = 'local:redirectSettings'
const REDIRECT_ENABLED_KEY = 'local:redirectEnabled'
export const REGEX_SOURCE_PREFIX = 'regex:'

export interface RedirectSetting {
    source: string
    target: string
}

export const redirectSettingsProvider = storage.defineItem<RedirectSetting[]>(REDIRECT_SETTING_KEY, { fallback: [], version: 1 })
export const redirectEnabledProvider = storage.defineItem<boolean>(REDIRECT_ENABLED_KEY, { fallback: true, version: 1 })
export const redirectSyncFailedProvider = storage.defineItem<boolean>('local:redirectSyncFailed', { fallback: false })

export const isRegexSource = (source: string) => source.startsWith(REGEX_SOURCE_PREFIX)

const redirectRegex = (source: string) => isRegexSource(source)
    ? source.slice(REGEX_SOURCE_PREFIX.length)
    : regexUrlFilter(source)

function isLiteralUrlPrefix(value: string) {
    return value.length > 0 && !/^(?:[/?#]|https?:\/\/)/i.test(value)
        && URL.canParse('https://' + value)
}

function isRuleField(value: unknown): value is string {
    return typeof value === 'string' && !/[\u0000-\u001f\u007f]/.test(value)
}

export const isRedirectSourceSupported = async (source: string) => {
    if (!isRuleField(source) || (!isRegexSource(source) && !isLiteralUrlPrefix(source))) return false
    const regex = redirectRegex(source)
    if (!regex) return false

    const { isSupported } = await browser.declarativeNetRequest.isRegexSupported({
        regex,
        isCaseSensitive: isRegexSource(source),
        requireCapturing: true,
    })
    return isSupported
}

export const isRedirectTargetValid = (source: string, target: string) => {
    if (!isRuleField(target)) return false
    if (!isRegexSource(source)) return isLiteralUrlPrefix(target)
    return /^https?:\/\//i.test(target) && URL.canParse(target)
}

export async function validateRedirectSettings(
    settings: RedirectSetting[],
    isCurrent: () => boolean = () => true,
) {
    if (!Array.isArray(settings)) {
        throw new Error('Invalid redirect rules.')
    }
    const batchSize = 8
    for (let offset = 0; offset < settings.length && isCurrent(); offset += batchSize) {
        const valid = await Promise.all(settings.slice(offset, offset + batchSize).map(async setting =>
            setting && isRuleField(setting.source) && isRedirectTargetValid(setting.source, setting.target)
            && await isRedirectSourceSupported(setting.source),
        ))
        const invalidIndex = valid.findIndex(supported => !supported)
        if (invalidIndex >= 0) throw new Error('Invalid source or destination in rule ' + (offset + invalidIndex + 1) + '.')
    }
}

export const buildRedirectRules = (settings: RedirectSetting[]) =>
    settings.map(({ source, target }, index) => {
        const regexSource = isRegexSource(source)
        // Chrome uses backslash-number references in regex substitutions.
        const regexSubstitution = regexSource
            ? target.replaceAll('\\', '\\\\').replace(/\$([1-9])/g, '\\$1')
            : `\\1${target}\\2`

        return {
            id: index + 1,
            priority: settings.length - index,
            action: {
                type: 'redirect' as const,
                redirect: { regexSubstitution },
            },
            condition: {
                regexFilter: redirectRegex(source),
                isUrlFilterCaseSensitive: regexSource,
                resourceTypes: ['main_frame' as const],
            },
        }
    })

export function activeRulesMatch(
    currentRules: Browser.declarativeNetRequest.Rule[],
    expected: ReturnType<typeof buildRedirectRules>,
) {
    const actual = new Map(currentRules.map(rule => [rule.id, rule]))
    return actual.size === expected.length && expected.every(rule => {
        const current = actual.get(rule.id)
        return current?.action.type === rule.action.type
            && current.action.redirect?.regexSubstitution === rule.action.redirect.regexSubstitution
            && current.condition.regexFilter === rule.condition.regexFilter
            && Boolean(current.condition.isUrlFilterCaseSensitive) === rule.condition.isUrlFilterCaseSensitive
            && (current.priority ?? 1) === rule.priority
            && current.condition.resourceTypes?.length === 1
            && current.condition.resourceTypes[0] === rule.condition.resourceTypes[0]
    })
}

export const replaceRedirectRules = async (
    nextRules: Browser.declarativeNetRequest.Rule[],
    currentRules?: Browser.declarativeNetRequest.Rule[],
) => {
    const rules = currentRules ?? await browser.declarativeNetRequest.getDynamicRules()
    await browser.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: rules.map(rule => rule.id),
        addRules: nextRules,
    })
}
