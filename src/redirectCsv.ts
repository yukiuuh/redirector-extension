import Papa, { type ParseResult } from 'papaparse'
import type { RedirectSetting } from './RedirectSetting'

export async function readRedirectCsv(file: File): Promise<RedirectSetting[]> {
    const result = await new Promise<ParseResult<string[]>>((resolve, reject) => {
        Papa.parse<string[]>(file, {
            header: false,
            skipEmptyLines: true,
            worker: !import.meta.env.FIREFOX,
            complete: resolve,
            error: reject,
        })
    })
    if (result.errors.length > 0 || result.data.some(row => row.length !== 2)) {
        throw new Error('Use a CSV with one source and target per row.')
    }
    return result.data.map(([source = '', target = '']) => ({ source, target }))
}

export function serializeRedirectCsv(settings: RedirectSetting[]) {
    const rows = settings.map(({ source, target }) => [source, target])
    return Papa.unparse(rows, { quotes: true })
}

export function exportRedirectSettings(settings: RedirectSetting[]) {
    const blob = new Blob([serializeRedirectCsv(settings)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'redirector.csv'
    try {
        document.body.appendChild(link)
        link.click()
    } finally {
        link.remove()
        URL.revokeObjectURL(url)
    }
}
