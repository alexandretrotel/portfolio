# portfolio

A small [Astro](https://astro.build) site deployed to Cloudflare as static files.

## Commands

```sh
mise install        # node and pnpm, versions in mise.toml
pnpm install        # dependencies

pnpm run dev        # local dev server
pnpm run build      # build to dist/
pnpm run preview    # serve the built site locally
pnpm run deploy     # build and deploy to Cloudflare
pnpm run format     # format the code
pnpm run diagrams   # render the Mermaid diagrams to SVG
```

## Design system

Each layer only uses the ones above it.

| Layer      | Location                            | Content                                       |
| ---------- | ----------------------------------- | --------------------------------------------- |
| Tokens     | `src/styles/tokens.css`             | type, weights, spacing, sizes and motion      |
| Theme      | `src/styles/theme.css`              | light and dark colors                         |
| Base       | `src/styles/base.css`               | reset and bare HTML elements                  |
| Primitives | `src/styles/{primitives,prose}.css` | `.container`, `.flow`, `.quiet` and `.prose`  |
| Components | `src/components`                    | markup with scoped styles, data through props |
| Pages      | `src/layouts` and `src/pages`       | composition only, no styles                   |
