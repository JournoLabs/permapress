# PermaPress

A publishing product built on permanent, content-addressed records: post content and images live on
Arweave, and each publication is attested on Ethereum via EAS. This repository holds the authoring
app (web and desktop), the public site that renders published posts, and the Imprint design system.
[`AGENTS.md`](./AGENTS.md) maps the workspaces.

The [documentation](https://permapress.xyz/docs) covers running the app, the Reader and the API, and what
can be self-hosted today.

## Run it

You need [Bun](https://bun.sh) 1.4.5 or later, [Node.js](https://nodejs.org) 22 or later and
[mkcert](https://github.com/FiloSottile/mkcert), with `mkcert -install` run once.

```bash
bun install
cp .env.example .env
```

Set `VITE_THIRDWEB_CLIENT_ID` in `.env` to the client ID of a [thirdweb](https://thirdweb.com)
project. The app doesn't start without it; the Reader needs no settings.

| Command | Starts |
| --- | --- |
| `bun run dev:web` | The web app at `https://app.local.permapress.xyz:5173` and the Reader at `https://local.permapress.xyz:5173`. The first run asks for your password to add both names to `/etc/hosts` |
| `bun run dev:reader` | The Reader alone, at `http://localhost:4321` |
| `bun run dev` | The desktop app. It uses port 5173 too, so stop `dev:web` first |

Publishing from the web app, billing and Auto-publish also need
[`permapress-api`](https://github.com/JournoLabs/permapress-api). `bun run check` runs the type check,
the linter and every test.

Contributing, including which branch to target, is in
[`CONTRIBUTING.md`](./CONTRIBUTING.md). Report vulnerabilities as [`SECURITY.md`](./SECURITY.md) says.

## Licence

The code is MIT-licensed; see [`LICENSE`](./LICENSE). That licence covers this repository's code
only. The licence an author chooses for their posts is separate from it. The PermaPress name and
logo are covered by [`TRADEMARK.md`](./TRADEMARK.md).
