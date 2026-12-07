import {
    activeRulesMatch,
    buildRedirectRules,
    redirectEnabledProvider,
    redirectSettingsProvider,
    redirectSyncFailedProvider,
    replaceRedirectRules,
    type RedirectSetting,
    validateRedirectSettings,
} from '@/src/RedirectSetting'
import { redirectChangeMessage, type RedirectChange, type RedirectChangeResponse } from '@/src/redirectChanges'

const ruleKey = ({ source, target }: RedirectSetting) => JSON.stringify([source, target])

function appendRules(current: RedirectSetting[], additions: RedirectSetting[]) {
    const seen = new Set(current.map(ruleKey))
    const next = [...current]
    for (const setting of additions) {
        const key = ruleKey(setting)
        if (seen.has(key)) continue
        seen.add(key)
        next.push(setting)
    }
    return next
}

async function recordSyncFailure(failed: boolean) {
    try {
        await redirectSyncFailedProvider.setValue(failed)
    } catch (error) {
        console.error('Could not save redirect status', error)
    }
}

async function syncSavedRules() {
    try {
        const [settings, enabled, currentRules] = await Promise.all([
            redirectSettingsProvider.getValue(),
            redirectEnabledProvider.getValue(),
            browser.declarativeNetRequest.getDynamicRules(),
        ])
        const expected = enabled ? buildRedirectRules(settings) : []
        if (!activeRulesMatch(currentRules, expected)) await replaceRedirectRules(expected, currentRules)
        await recordSyncFailure(false)
    } catch (error) {
        console.error('Could not restore saved redirects', error)
        await recordSyncFailure(true)
    }
}

async function applyChange(change: RedirectChange) {
    const [savedSettings, wasEnabled, activeRules] = await Promise.all([
        redirectSettingsProvider.getValue(),
        redirectEnabledProvider.getValue(),
        browser.declarativeNetRequest.getDynamicRules(),
    ])
    let settings = savedSettings
    let enabled = wasEnabled

    switch (change.type) {
        case 'append':
            await validateRedirectSettings(change.settings)
            settings = appendRules(settings, change.settings)
            break
        case 'edit':
        case 'delete': {
            const previous = ruleKey(change.previous)
            const index = settings.findIndex(setting => ruleKey(setting) === previous)
            if (index < 0) throw new Error('The rule has changed. Open it again.')
            const replacement = change.type === 'edit' ? [change.setting] : []
            await validateRedirectSettings(replacement)
            settings = appendRules(settings.filter((_, position) => position !== index), replacement)
            break
        }
        case 'clear':
            settings = []
            break
        case 'enable':
            if (typeof change.enabled !== 'boolean') throw new Error('Invalid redirect status.')
            enabled = change.enabled
            break
        default:
            throw new Error('Unknown redirect operation.')
    }
    try {
        await replaceRedirectRules(enabled ? buildRedirectRules(settings) : [], activeRules)
    } catch {
        throw new Error('The browser could not apply these rules.')
    }

    try {
        if (change.type === 'enable') await redirectEnabledProvider.setValue(enabled)
        else await redirectSettingsProvider.setValue(settings)
    } catch {
        try {
            await replaceRedirectRules(activeRules)
        } catch {
            await recordSyncFailure(true)
            throw new Error('Could not save settings or restore the previous rules.')
        }
        throw new Error('Could not save settings.')
    }
    await recordSyncFailure(false)
}

export default defineBackground(() => {
    let pending = Promise.resolve()
    function enqueue(work: () => Promise<void>) {
        const previous = pending
        const result = (async () => {
            await previous.catch(() => {})
            await work()
        })()
        pending = result
        return result
    }

    const sync = () => { void enqueue(syncSavedRules) }
    browser.runtime.onInstalled.addListener(sync)
    browser.runtime.onStartup.addListener(sync)
    browser.runtime.onMessage.addListener((request, sender, respond) => {
        if (request?.type !== redirectChangeMessage || sender.id !== browser.runtime.id
            || !sender.url?.startsWith(browser.runtime.getURL(''))) return

        const change = async () => {
            let response: RedirectChangeResponse
            try {
                await enqueue(() => applyChange(request.change))
                response = { ok: true }
            } catch (error) {
                response = { ok: false, error: error instanceof Error ? error.message : 'Could not update redirects.' }
            }
            respond(response)
        }
        void change()
        return true
    })
    sync()
})
