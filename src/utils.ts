export const escapeForRegex = (input: string): string => {
    return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export const regexUrlFilter = (url: string) => {
    return `^(https?://)${escapeForRegex(url)}(/|$)`
}
