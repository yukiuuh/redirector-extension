import { CdsInput } from '@cds/react/input'
import { useEffect, useId, useMemo, useState } from 'react'
import { createRedirectChecker } from '@/src/checkRedirect'
import {
    activeRulesMatch, buildRedirectRules,
    redirectEnabledProvider, redirectSyncFailedProvider, type RedirectSetting,
} from '@/src/RedirectSetting'

type Verification = { settings: RedirectSetting[]; enabled: boolean; input: string; matched: boolean }

export function RedirectRuleCheck({ settings, saving }: { settings: RedirectSetting[]; saving: boolean }) {
    const inputId = useId()
    const [input, setInput] = useState('')
    const [enabled, setEnabled] = useState<boolean>()
    const [syncFailed, setSyncFailed] = useState(false)
    const [verification, setVerification] = useState<Verification>()
    const hasInput = input.trim().length > 0
    const checkedSettings = verification?.settings === settings && verification.enabled === enabled
    const verifiedSettings = checkedSettings && verification.matched
    const check = useMemo(() => hasInput && verifiedSettings
        ? createRedirectChecker(settings) : null, [settings, hasInput, verifiedSettings])
    const checkedInput = checkedSettings && verification.input === input
    const result = checkedInput && !saving && !syncFailed ? check?.(input) : null
    const unableToCheck = syncFailed || (checkedInput && !saving && !verifiedSettings)
    const invalid = result?.status === 'invalid-url'
    const destination = result?.status === 'match' ? result.destination : null
    const isWebDestination = destination !== null && /^https?:\/\//i.test(destination)

    useEffect(() => {
        let readPending = true
        let statusPending = true
        const unwatch = redirectEnabledProvider.watch(value => {
            readPending = false
            setEnabled(value)
        })
        const unwatchStatus = redirectSyncFailedProvider.watch(value => {
            statusPending = false
            setSyncFailed(value)
        })
        const readEnabled = async () => {
            try {
                const [value, failed] = await Promise.all([
                    redirectEnabledProvider.getValue(),
                    redirectSyncFailedProvider.getValue(),
                ])
                if (readPending) setEnabled(value)
                if (statusPending) setSyncFailed(failed)
            } catch (error) {
                console.error('Failed to read redirect status', error)
            }
        }
        void readEnabled()
        return () => {
            readPending = false
            statusPending = false
            unwatch()
            unwatchStatus()
        }
    }, [])

    useEffect(() => {
        if (saving) {
            setVerification(undefined)
            return
        }
        if (!hasInput || enabled === undefined) return
        let active = true
        const timer = setTimeout(async () => {
            let matched = false
            try {
                const wanted = enabled ? buildRedirectRules(settings) : []
                const current = await browser.declarativeNetRequest.getDynamicRules()
                matched = activeRulesMatch(current, wanted)
            } catch {
                // The checker cannot describe active redirects until it has verified them.
            }
            if (active) setVerification({ settings, enabled, input, matched })
        }, 60)
        return () => {
            active = false
            clearTimeout(timer)
        }
    }, [settings, enabled, input, hasInput, saving, syncFailed])

    return (
        <div className="rule-check">
            <CdsInput status={invalid ? 'error' : 'neutral'}>
                <label htmlFor={inputId}>Check URL</label>
                <input
                    id={inputId}
                    type="url"
                    value={input}
                    placeholder="https://"
                    autoComplete="off"
                    spellCheck={false}
                    aria-invalid={invalid}
                    onChange={event => setInput(event.currentTarget.value)}
                />
            </CdsInput>
            <div className="rule-check-result" aria-live="polite" aria-atomic="true">
                {unableToCheck && <p>Saved rules could not be verified.</p>}
                {invalid && <p>Invalid URL</p>}
                {result?.status === 'no-match' && <p>No matching rule</p>}
                {result?.status === 'unavailable' && <p>Unable to check <code>{result.source}</code></p>}
                {result?.status === 'match' && (
                    <>
                        {!enabled && <p>Redirects off</p>}
                        <dl>
                            <dt>Rule</dt>
                            <dd>{result.source}</dd>
                            <dt>Destination</dt>
                            <dd>
                                {isWebDestination ? (
                                    <a href={destination} target="_blank" rel="noopener noreferrer">{destination}</a>
                                ) : destination ?? 'No redirect'}
                            </dd>
                        </dl>
                    </>
                )}
            </div>
        </div>
    )
}
