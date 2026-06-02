# murmur Setup Reference

Run:

```bash
pnpm install
pnpm build
pnpm test
pnpm murmur setup
```

The setup wizard writes `~/.config/murmur/config.json` with `0600` permissions.

For official X API collection, the user needs an app-only Bearer Token from `console.x.com`:

1. Create or open an X Developer app.
2. Go to Keys and Tokens.
3. Copy the Bearer Token.
4. Paste it into the terminal setup wizard, not into chat.

Example commands:

```bash
pnpm murmur run @xdevelopers --source x --limit 50
pnpm murmur run @xdevelopers --source twitterapi --limit 50
pnpm murmur run @handle --source apify --input path/to/export.json --limit 1000
```
