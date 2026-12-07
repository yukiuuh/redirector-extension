import type { RedirectSetting } from './RedirectSetting'

export const redirectChangeMessage = 'redirector:change-rules'

export type RedirectChange =
    | { type: 'append'; settings: RedirectSetting[] }
    | { type: 'edit'; previous: RedirectSetting; setting: RedirectSetting }
    | { type: 'delete'; previous: RedirectSetting }
    | { type: 'clear' }
    | { type: 'enable'; enabled: boolean }

export type RedirectChangeResponse = { ok: true } | { ok: false; error: string }

export async function changeRedirectRules(change: RedirectChange) {
    const response: RedirectChangeResponse | undefined = await browser.runtime.sendMessage({
        type: redirectChangeMessage, change,
    })
    if (!response) throw new Error('Could not reach Redirector.')
    if (!response.ok) throw new Error(response.error)
}
