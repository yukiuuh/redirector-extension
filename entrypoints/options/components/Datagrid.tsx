import { CdsGrid, CdsGridCell, CdsGridColumn, CdsGridRow } from "@cds/react/grid"
import { CdsDropdown } from "@cds/react/dropdown"
import { CdsButton } from "@cds/react/button"
import { CdsButtonAction } from "@cds/react/button-action"
import { CdsButtonInline } from "@cds/react/button-inline"
import { useEffect, useId, useState } from "react"
import type { RedirectSetting } from "@/src/RedirectSetting"

const pageSize = 50
const columns = ['source', 'target'] as const

type Props = {
    data: RedirectSetting[]
    withAction?: boolean
    onDeleted?: (setting: RedirectSetting) => void
    onEdit?: (setting: RedirectSetting) => void
}

export const Datagrid: React.FC<Props> = (props) => {
    const { data, onDeleted, onEdit } = props
    const baseId = useId()
    const [page, setPage] = useState(0)
    const [selection, setSelection] = useState<{ anchor: string; setting: RedirectSetting }>()
    const withAction = props?.withAction || false
    const currentPage = Math.min(page, Math.max(0, Math.ceil(data.length / pageSize) - 1))
    const first = currentPage * pageSize
    const last = Math.min(first + pageSize, data.length)

    useEffect(() => { setSelection(undefined) }, [data, first])

    if (!data.length) return null

    return (
        <>
            <CdsGrid height="60vh">
                {withAction && <CdsGridColumn type="action"></CdsGridColumn>}
                {columns.map((c) => (<CdsGridColumn key={c}>{c}</CdsGridColumn>))}
                {data.slice(first, last).map((d, i) => (
                    <CdsGridRow key={first + i}>
                        {withAction &&
                            <CdsGridCell>
                                <CdsButtonAction id={`${baseId}${first + i}`} onClick={event => {
                                    setSelection({ anchor: event.currentTarget.id, setting: d })
                                }} />
                            </CdsGridCell>
                        }
                        {columns.map(column => (
                            <CdsGridCell key={column}>{d[column]}</CdsGridCell>
                        ))}
                    </CdsGridRow>
                ))}
            </CdsGrid>
            {data.length > pageSize && (
                <div cds-layout="horizontal gap:md align:vertical-center">
                    <CdsButtonInline disabled={first === 0} onClick={() => setPage(currentPage - 1)}>Previous</CdsButtonInline>
                    <span>{first + 1}–{last} of {data.length}</span>
                    <CdsButtonInline disabled={last === data.length} onClick={() => setPage(currentPage + 1)}>Next</CdsButtonInline>
                </div>
            )}
            <CdsDropdown anchor={CSS.escape(selection?.anchor ?? '')} hidden={!selection}
                onCloseChange={() => { setSelection(undefined) }}>
                <CdsButton block action="flat" size="sm" onClick={() => {
                    if (selection) onEdit?.(selection.setting)
                    setSelection(undefined)
                }}>Edit</CdsButton>
                <CdsButton block action="flat" size="sm" onClick={() => {
                    if (selection) onDeleted?.(selection.setting)
                    setSelection(undefined)
                }}>Delete</CdsButton>
            </CdsDropdown>
        </>
    )
}
