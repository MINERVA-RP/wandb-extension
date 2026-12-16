# Weights & Biases for Minerva

Shows your Weights & Biases runs in Minerva: which are running, which finished, and when each one started, for a team or a user. It's also the example extension for anyone writing their own.

This extension isn't installable yet. It's being built together with Minerva's extension support, and this repository will follow that work.

## What's here

| Path | What it is |
| --- | --- |
| `manifest.json` | The extension's name, what it adds to Minerva and what it can reach |
| `src/wandb-api.ts` | The W&B GraphQL client. It has no DOM and no Minerva API, so it runs in plain Node |
| `test/` | Tests for the client, run with Vitest |

The widget and its settings page come next.

## Develop

```bash
npm install
npm test
npm run typecheck
```

## What it can reach

It connects to `api.wandb.ai` and nothing else. If you use a self-hosted W&B server, Minerva asks you before the extension connects to it. Your API key stays in your computer's keychain and is never saved in your spaces.

## License

Apache-2.0. See `LICENSE` and `NOTICE`.
