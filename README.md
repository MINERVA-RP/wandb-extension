# Weights & Biases for Minerva

Shows your Weights & Biases runs in Minerva: which are running, which finished, and when each one started, for a team or a user. It's also the example extension for anyone writing their own.

Released versions of Minerva can't install extensions yet. This repository is being built alongside that work.

## What it adds

- A **W&B runs** widget for any space. It shows runs for a team or user, or for one of their projects, with running runs first, and refreshes while it's on screen. Click a run to open it in Minerva's browser, or right-click it to open it in your system browser.
- A settings page for your API key, and for the address of a self-hosted W&B server.

## What it can reach

It connects to `api.wandb.ai` and nothing else. If you use a self-hosted W&B server, Minerva asks you before the extension connects to it. Your API key stays in your computer's keychain and is never saved in your spaces.

## What's here

| Path | What it is |
| --- | --- |
| `manifest.json` | The extension's name, what it adds to Minerva and what it can reach |
| `src/wandb-api.ts` | The W&B GraphQL client. It has no DOM and no Minerva API, so it runs in plain Node |
| `src/view.ts` | What the widget shows, worked out from the W&B data. Also plain Node |
| `src/widget.ts` | The runs widget |
| `src/settings.ts` | The settings page |
| `src/connection.ts` | Where the key and server address are kept, and requests through Minerva |
| `types/minerva.d.ts` | Minerva's extension API, the global `minerva` |
| `scripts/` | The build and the packaging |
| `test/` | Tests for the client and the view, run with Vitest |

## Develop

```bash
npm install
npm test
npm run typecheck
npm run package
```

`npm run build` bundles each script the manifest names into `dist/`, one file per script with no imports. That's what Minerva runs. `npm run package` builds and then writes `wandb-<version>.zip`, the file you install.

## License

Apache-2.0. See `LICENSE` and `NOTICE`.
