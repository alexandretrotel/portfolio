#!/bin/sh
set -eu

run() {
  pnpm --silent dlx --package=@mermaid-js/mermaid-cli "$@"
}

render() {
  run mmdc -q -b transparent -c scripts/mermaid.json -i "$1" -o "$2" -t "$3"
}

run puppeteer browsers install chrome-headless-shell > /dev/null

for src in src/content/articles/*/diagrams/*.mmd; do
  article=${src#src/content/articles/}
  out=public/diagrams/${article%%/*}/$(basename "$src" .mmd)
  mkdir -p "$(dirname "$out")"
  render "$src" "$out-light.svg" neutral
  render "$src" "$out-dark.svg" dark
done

# Mermaid only sets a maximum width, so give each SVG its real width.
perl -pi -e 's/width="100%"(.*?)max-width: ([\d.]+)px;/width="$2"$1max-width: $2px;/' public/diagrams/*/*.svg
