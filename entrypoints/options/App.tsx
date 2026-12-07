import { useEffect, useRef, useState } from 'react'
import { CdsButtonInline } from '@cds/react/button-inline'
import { redirectSettingsProvider, type RedirectSetting } from '@/src/RedirectSetting'
import { changeRedirectRules, type RedirectChange } from '@/src/redirectChanges'
import { exportRedirectSettings } from '@/src/redirectCsv'
import { ConfirmModal } from './components/ConfirmModal'
import { Datagrid } from './components/Datagrid'
import { EditModal } from './components/EditModal'
import { Header } from './components/Header'
import { ImportModal } from './components/ImportModal'
import { RedirectRuleCheck } from './components/RedirectRuleCheck'

type Dialog =
    | { type: 'edit'; previous?: RedirectSetting }
    | { type: 'import' }
    | { type: 'clear' }

function App() {
    const [redirectSettings, setRedirectSettings] = useState<RedirectSetting[]>([])
    const [dialog, setDialog] = useState<Dialog | null>(null)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState<string>()
    const savePending = useRef(false)

    useEffect(() => {
        let initial = true
        const stopWatching = redirectSettingsProvider.watch(settings => {
            initial = false
            setRedirectSettings(settings)
        })
        async function load() {
            try {
                const settings = await redirectSettingsProvider.getValue()
                if (initial) setRedirectSettings(settings)
            } catch {
                if (initial) setError('Could not read redirect settings.')
            }
        }
        void load()
        return () => {
            initial = false
            stopWatching()
        }
    }, [])

    function showDialog(next: Dialog | null) {
        if (savePending.current) return
        setError(undefined)
        setDialog(next)
    }

    async function save(change: RedirectChange) {
        if (savePending.current) return
        savePending.current = true
        setSaving(true)
        setError(undefined)
        try {
            await changeRedirectRules(change)
            setDialog(null)
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Could not update redirects.')
        } finally {
            savePending.current = false
            setSaving(false)
        }
    }

    return (
        <>
            <div className="main-container">
                <Header />
                <div className="content-container">
                    <div className="content-area" cds-layout="m-t:md">
                        <h3>Redirect Settings</h3>
                        {error && !dialog && <p role="alert">{error}</p>}
                        <RedirectRuleCheck settings={redirectSettings} saving={saving} />
                        <div cds-layout="horizontal gap:lg p:md">
                            <CdsButtonInline disabled={saving} onClick={() => showDialog({ type: 'edit' })}>Add</CdsButtonInline>
                            <CdsButtonInline disabled={saving} onClick={() => showDialog({ type: 'import' })}>Import</CdsButtonInline>
                            <CdsButtonInline onClick={() => {
                                try {
                                    exportRedirectSettings(redirectSettings)
                                } catch {
                                    setError('Could not export redirect settings.')
                                }
                            }}>Export</CdsButtonInline>
                            <CdsButtonInline disabled={saving} onClick={() => showDialog({ type: 'clear' })}>Delete All</CdsButtonInline>
                        </div>
                        <Datagrid
                            onDeleted={previous => { void save({ type: 'delete', previous }) }}
                            onEdit={previous => showDialog({ type: 'edit', previous })}
                            withAction={true}
                            data={redirectSettings}
                        />
                    </div>
                </div>
            </div>
            {dialog?.type === 'import' && (
                <ImportModal saving={saving} error={error} onCloseChange={() => showDialog(null)}
                    onActionOk={settings => { void save({ type: 'append', settings }) }} />
            )}
            {dialog?.type === 'edit' && (
                <EditModal initialSetting={dialog.previous} saving={saving} error={error}
                    onCloseChange={() => showDialog(null)} onActionOk={setting => {
                        void save(dialog.previous
                            ? { type: 'edit', previous: dialog.previous, setting }
                            : { type: 'append', settings: [setting] })
                    }} />
            )}
            <ConfirmModal title="Confirm" message="Delete all redirect settings?"
                visible={dialog?.type === 'clear'} actionDisabled={saving} error={error}
                onCloseChange={() => showDialog(null)} onActionOk={() => { void save({ type: 'clear' }) }} />
        </>
    )
}

export default App
