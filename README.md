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

## Design system

Each layer only uses the ones above it.

| Layer | Location | Content |
| --- | --- | --- |
| Tokens | `src/styles/tokens.css` | type, weights, sizes and motion |
| Theme | `src/styles/theme.css` | light and dark colors |
| Base | `src/styles/base.css` | reset and bare HTML elements |
| Primitives | `src/styles/{primitives,prose}.css` | `.container`, `.flow`, `.quiet` and `.prose` |
| Components | `src/components` | markup with scoped styles, data through props |
| Pages | `src/layouts` and `src/pages` | composition only, no styles |

- A value becomes a token once several places share it.
- A style without markup is a class. A style with markup is a component.
- Components never import from `@data` or `@lib`.

To reuse it in another Astro project, copy `src/styles` and `src/components`, then edit `theme.css`.
