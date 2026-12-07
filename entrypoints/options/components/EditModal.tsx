import { useEffect, useId, useState } from 'react'
import { CdsControlAction, CdsControlMessage, CdsFormGroup } from '@cds/react/forms'
import { CdsInput } from '@cds/react/input'
import { CdsRadio, CdsRadioGroup } from '@cds/react/radio'
import {
    REGEX_SOURCE_PREFIX,
    isRedirectSourceSupported,
    isRedirectTargetValid,
    isRegexSource,
    type RedirectSetting,
} from '@/src/RedirectSetting'
import { Modal } from './Modal'

type MatchMode = 'prefix' | 'regex'
const emptyDraft: RedirectSetting = { source: '', target: '' }

type Props = {
    initialSetting?: RedirectSetting
    saving?: boolean
    error?: string
    onCloseChange: (event: Event) => void
    onActionOk: (setting: RedirectSetting) => void
}

export function EditModal({ initialSetting, saving, error, onCloseChange, onActionOk }: Props) {
    const fieldId = useId()
    const sourceId = fieldId + '-source'
    const targetId = fieldId + '-target'
    const initialSource = initialSetting?.source ?? ''
    const initialMode = isRegexSource(initialSource) ? 'regex' : 'prefix'
    const [mode, setMode] = useState<MatchMode>(initialMode)
    const [drafts, setDrafts] = useState<Record<MatchMode, RedirectSetting>>(() => ({
        prefix: emptyDraft,
        regex: emptyDraft,
        [initialMode]: {
            source: initialMode === 'regex' ? initialSource.slice(REGEX_SOURCE_PREFIX.length) : initialSource,
            target: initialSetting?.target ?? '',
        },
    }))
    const [sourceCheck, setSourceCheck] = useState<{ source: string; supported: boolean }>()

    const regexMode = mode === 'regex'
    const { source, target } = drafts[mode]
    const savedSource = regexMode ? REGEX_SOURCE_PREFIX + source : source
    const needsRegexMode = !regexMode && isRegexSource(source)
    const hasSource = source.length > 0 && !needsRegexMode
    const checkedSource = sourceCheck?.source === savedSource
    const sourceInvalid = needsRegexMode || (checkedSource && !sourceCheck.supported)
    const targetValid = isRedirectTargetValid(savedSource, target)
    const targetInvalid = target.length > 0 && !targetValid
    const canSave = hasSource && checkedSource && sourceCheck.supported && targetValid

    useEffect(() => {
        if (!hasSource) return
        let active = true
        const validateSource = async () => {
            let supported = false
            try {
                supported = await isRedirectSourceSupported(savedSource)
            } catch (error) {
                console.error('Failed to validate redirect source', error)
            }
            if (active) setSourceCheck({ source: savedSource, supported })
        }
        void validateSource()
        return () => { active = false }
    }, [hasSource, savedSource])

    function updateDraft(field: keyof RedirectSetting, input: string) {
        const value = regexMode ? input : input.replace(/^https?:\/\//i, '')
        setDrafts(current => ({
            ...current,
            [mode]: { ...current[mode], [field]: value },
        }))
    }

    return (
        <Modal
            size="lg"
            title={initialSetting ? 'Edit' : 'Add'}
            onCloseChange={onCloseChange}
            actionDisabled={!canSave || saving}
            error={error}
            onActionOk={() => {
                if (canSave) onActionOk({ source: savedSource, target })
            }}
        >
            <div cds-layout="vertical gap:md">
                <CdsRadioGroup layout="vertical-inline">
                    <label>Match type</label>
                    <CdsRadio>
                        <label>URL prefix</label>
                        <input type="radio" name={fieldId} checked={!regexMode} disabled={saving} onChange={() => setMode('prefix')} />
                    </CdsRadio>
                    <CdsRadio>
                        <label>Regex</label>
                        <input type="radio" name={fieldId} checked={regexMode} disabled={saving} onChange={() => setMode('regex')} />
                    </CdsRadio>
                </CdsRadioGroup>
                <CdsFormGroup>
                    <CdsInput status={sourceInvalid ? 'error' : 'neutral'}>
                        <label htmlFor={sourceId}>{regexMode ? 'Source regex' : 'Source prefix'}</label>
                        <input
                            id={sourceId}
                            value={source}
                            disabled={saving}
                            spellCheck={false}
                            onChange={event => updateDraft('source', event.currentTarget.value)}
                        />
                        {!regexMode && <CdsControlAction inert action="prefix">http(s)://</CdsControlAction>}
                        {sourceInvalid && (
                            <CdsControlMessage status="error">
                                {needsRegexMode ? 'Select Regex for this pattern' : regexMode ? 'Invalid regex' : 'Invalid prefix'}
                            </CdsControlMessage>
                        )}
                    </CdsInput>
                    <CdsInput status={targetInvalid ? 'error' : 'neutral'}>
                        <label htmlFor={targetId}>{regexMode ? 'Target URL' : 'Target prefix'}</label>
                        <input
                            id={targetId}
                            type={regexMode ? 'url' : 'text'}
                            placeholder={regexMode ? 'https://' : undefined}
                            value={target}
                            disabled={saving}
                            spellCheck={false}
                            onChange={event => updateDraft('target', event.currentTarget.value)}
                        />
                        {!regexMode && <CdsControlAction inert action="prefix">http(s)://</CdsControlAction>}
                        {(regexMode || targetInvalid) && (
                            <CdsControlMessage status={targetInvalid ? 'error' : 'neutral'}>
                                {targetInvalid
                                    ? regexMode ? 'Enter a full HTTP(S) URL' : 'Enter a host or path prefix'
                                    : <>Capture groups <code>$1</code>–<code>$9</code></>}
                            </CdsControlMessage>
                        )}
                    </CdsInput>
                </CdsFormGroup>
            </div>
        </Modal>
    )
}
