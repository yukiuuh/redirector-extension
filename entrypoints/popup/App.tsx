import { useEffect, useState } from 'react';
import { CdsToggle } from '@cds/react/toggle';
import { CdsIcon } from '@cds/react/icon';
import { ClarityIcons, cogIcon } from '@cds/core/icon';
import { CdsButtonInline } from '@cds/react/button-inline';
import { redirectEnabledProvider, redirectSyncFailedProvider } from '@/src/RedirectSetting';
import { changeRedirectRules } from '@/src/redirectChanges';

ClarityIcons.addIcons(cogIcon);

function App() {
  const [redirectEnabled, setRedirectEnabled] = useState(true)
  const [syncFailed, setSyncFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()

  useEffect(() => {
    let readEnabled = true
    let readStatus = true
    const stopEnabled = redirectEnabledProvider.watch(value => {
      readEnabled = false
      setRedirectEnabled(value)
    })
    const stopStatus = redirectSyncFailedProvider.watch(value => {
      readStatus = false
      setSyncFailed(value)
    })
    async function load() {
      try {
        const [enabled, failed] = await Promise.all([
          redirectEnabledProvider.getValue(),
          redirectSyncFailedProvider.getValue(),
        ])
        if (readEnabled) setRedirectEnabled(enabled)
        if (readStatus) setSyncFailed(failed)
      } catch {
        if (readEnabled || readStatus) setError('Could not read redirect status.')
      }
    }
    void load()
    return () => {
      readEnabled = false
      readStatus = false
      stopEnabled()
      stopStatus()
    }
  }, [])

  async function toggle(enabled: boolean) {
    setSaving(true)
    setError(undefined)
    try {
      await changeRedirectRules({ type: 'enable', enabled })
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not update redirects.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div cds-layout="vertical p:md gap:md">
        <div cds-layout="horizontal align:vertical-center">
          <h1 cds-text="section">Redirector</h1>
          <CdsToggle cds-layout="align:right">
            <label></label>
            <input type="checkbox" aria-label="Redirects" checked={redirectEnabled} disabled={saving}
              onChange={event => { void toggle(event.currentTarget.checked) }} />
          </CdsToggle>
          <CdsButtonInline onClick={() => {
            browser.runtime.openOptionsPage()
          }}>
            <CdsIcon shape="cog" />
          </CdsButtonInline>
        </div>
        {(error || syncFailed) && <p role="alert">{error ?? 'Saved rules could not be applied.'}</p>}
      </div>
    </>
  );
}

export default App;
