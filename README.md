# portfolio

A small [Astro](https://astro.build) site deployed to Cloudflare Workers static assets.

## Commands

```sh
fnm install   # installs node from .node-version (pnpm comes from packageManager)
pnpm install  # also installs the lefthook pre-commit hook

pnpm run dev           # local dev server
pnpm run build         # build to dist/
pnpm run preview       # serve the built site locally
pnpm run deploy        # build and deploy with wrangler

pnpm run typecheck     # astro sync + tsrs (with @astrojs/ts-content-mapper)
pnpm run check         # lint and format check (ultracite)
pnpm run fix           # lint and format, applying fixes
```
