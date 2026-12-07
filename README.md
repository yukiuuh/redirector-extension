# Redirector

A simple browser extension to add user-defined URL redirections.

- WXT https://wxt.dev/
- React https://react.dev/
- Clarity Core https://core.clarity.design/
- Clarity Design System https://clarity.design/

## Regular expression redirects

Prefix the source with `regex:` to match a regular expression against the full URL.
Use a complete HTTP(S) target URL with `$1` through `$9` to insert captured values.
CSV files have two columns, source and target, with no header.

## Development

### Requirements

- pnpm
- Node.js 22.12 or newer

### Debug

```sh
pnpm install
pnpm dev
```

### Build

```sh
pnpm install
pnpm build
```
