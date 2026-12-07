import { useEffect, useRef, useState } from 'react'
import { type RedirectSetting, validateRedirectSettings } from '@/src/RedirectSetting'
import { readRedirectCsv } from '@/src/redirectCsv'
import FileLoader from './FileLoader'
import { Modal } from './Modal'
import { Datagrid } from './Datagrid'

type Props = {
    onCloseChange: (event: Event) => void
    onActionOk: (settings: RedirectSetting[]) => void
    saving: boolean
    error?: string
}

export function ImportModal({ onCloseChange, onActionOk, saving, error }: Props) {
    const [preview, setPreview] = useState<RedirectSetting[]>([])
    const [loading, setLoading] = useState(false)
    const [loadError, setLoadError] = useState<string>()
    const selection = useRef(0)

    useEffect(() => () => { selection.current++ }, [])

    async function load([file]: File[]) {
        const current = ++selection.current
        const isCurrent = () => selection.current === current
        setPreview([])
        setLoadError(undefined)
        setLoading(Boolean(file))
        if (!file) return

        try {
            const settings = await readRedirectCsv(file)
            if (!settings.length) throw new Error('No redirect rules found.')
            await validateRedirectSettings(settings, isCurrent)
            if (isCurrent()) setPreview(settings)
        } catch (error) {
            if (isCurrent()) setLoadError(error instanceof Error ? error.message : 'Could not read the CSV.')
        } finally {
            if (isCurrent()) setLoading(false)
        }
    }

    return (
        <Modal size="xl" title="Import" onCloseChange={onCloseChange}
            onActionOk={preview.length > 0 ? () => onActionOk(preview) : undefined}
            actionDisabled={loading || saving} error={error}>
            <div cds-layout="vertical gap:md">
                <FileLoader status={loadError ? 'error' : 'neutral'} loading={loading}
                    disabled={saving} onChangeFiles={load} />
                {loadError && <p role="alert">{loadError}</p>}
                {preview.length > 0 && <Datagrid data={preview} />}
            </div>
        </Modal>
    )
}
