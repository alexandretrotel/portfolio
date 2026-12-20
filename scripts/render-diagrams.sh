#!/bin/sh
set -eu

run() {
  pnpm --silent dlx --package=@mermaid-js/mermaid-cli "$@"
}

run puppeteer browsers install chrome-headless-shell > /dev/null

config=$(mktemp)
echo '{"fontFamily":"system-ui, sans-serif"}' > "$config"
trap 'rm -f "$config"' EXIT

for src in src/content/articles/*/diagrams/*.mmd; do
  article=$(basename "$(dirname "$(dirname "$src")")")
  out="public/diagrams/$article/$(basename "$src" .mmd)"
  mkdir -p "$(dirname "$out")"
  run mmdc -q -b transparent -c "$config" -t neutral -i "$src" -o "$out.svg"
  run mmdc -q -b transparent -c "$config" -t dark -i "$src" -o "$out-dark.svg"
done

perl -pi -e 's/width="100%"(.*?)max-width: ([\d.]+)px;/width="$2"$1max-width: $2px;/' public/diagrams/*/*.svg
