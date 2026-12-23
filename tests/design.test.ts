import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const MIN_TEXT_CONTRAST = 4.5;
const MIN_GRAPHIC_CONTRAST = 3;
// An x-height of 0.2 degrees, seen from 50 cm.
const MIN_TEXT_PX = 12.5;
const LINE_CHARS = { min: 45, max: 80 };
const REM = 16;

// Measured with the Apple system font.
const AVERAGE_CHAR_PX = 7.46;
const SITE_NAME_PX = 107;

// Optical adjustments, off the spacing scale on purpose.
const SPACING_EXCEPTIONS = new Set([
  "src/styles/base.css padding: 0.1rem 0.3rem",
  "src/components/BackLink.astro padding: 0.5rem 0.75rem",
  "src/components/BackLink.astro padding: 0.2rem 0 0",
]);

const MODES = ["light", "dark"] as const;
type Mode = (typeof MODES)[number];
type Color = [red: number, green: number, blue: number, alpha: number];

const find = (text: string, pattern: RegExp): string => {
  const value = pattern.exec(text)?.[1];
  assert.ok(value !== undefined, `nothing matches ${pattern}`);
  return value.trim();
};

const readCss = (path: string): string => {
  const text = readFileSync(path, "utf-8");
  const css = path.endsWith(".astro")
    ? (/<style>(?<css>[\s\S]*)<\/style>/u.exec(text)?.[1] ?? "")
    : text;
  return css.replaceAll(/\/\*[\s\S]*?\*\//gu, "");
};

const tokens = readCss("src/styles/tokens.css");
const theme = readCss("src/styles/theme.css");
const base = readCss("src/styles/base.css");
const primitives = readCss("src/styles/primitives.css");
const prose = readCss("src/styles/prose.css");
const contents = readCss("src/components/TableOfContents.astro");
const backLink = readCss("src/components/BackLink.astro");

const token = (name: string): string =>
  find(tokens, new RegExp(`--${name}: ([^;]+);`, "u"));

const resolve = (value: string): string => {
  const name = /^var\(--([\w-]+)\)$/u.exec(value)?.[1];
  return name === undefined ? value : resolve(token(name));
};

const px = (value: string): number =>
  Number(find(resolve(value), /^([\d.]+)rem$/u)) * REM;

const zIndex = (css: string): number => Number(find(css, /z-index: (\d+);/u));

const breakpoint = (css: string): number =>
  px(find(css, /min-width: ([^)]+)\)/u));

// The centered column with the same side block on both sides.
const requiredWidth = (side: number): number =>
  px(token("width")) + 2 * (px(token("side-gap")) + side + px(token("gutter")));

const parseColor = (value: string): Color => {
  if (value.startsWith("#")) {
    const hex =
      value.length === 4 ? value.replaceAll(/[\da-f]/giu, "$&$&") : value;
    const channel = (start: number) =>
      Number.parseInt(hex.slice(start, start + 2), 16);
    return [channel(1), channel(3), channel(5), 1];
  }
  const parts = [...value.matchAll(/[\d.]+/gu)].map(Number);
  const [red, green, blue, alpha = 1] = parts;
  assert.ok(
    red !== undefined && green !== undefined && blue !== undefined,
    `cannot read the color ${value}`
  );
  return [red, green, blue, alpha];
};

const color = (name: string, mode: Mode): Color => {
  const value = find(
    theme,
    new RegExp(`--${name}: light-dark\\((.+)\\);`, "u")
  );
  const [light, dark] = value.split(/,\s*/u);
  assert.ok(
    light !== undefined && dark !== undefined,
    `--${name} needs a light and a dark color`
  );
  return parseColor(mode === "light" ? light : dark);
};

const linear = (channel: number): number => {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

const luminance = ([red, green, blue]: Color): number =>
  0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);

const contrast = (front: Color, back: Color): number => {
  const [red, green, blue, alpha] = front;
  const blend = (over: number, under: number) =>
    over * alpha + under * (1 - alpha);
  const a = luminance([
    blend(red, back[0]),
    blend(green, back[1]),
    blend(blue, back[2]),
    1,
  ]);
  const b = luminance(back);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

const assertContrast = (
  label: string,
  front: Color,
  back: Color,
  min: number
): void => {
  const value = contrast(front, back);
  assert.ok(value >= min, `${label}: ${value.toFixed(2)}, minimum ${min}`);
};

for (const mode of MODES) {
  test(`text is readable in ${mode} mode`, () => {
    for (const [front, back] of [
      ["foreground", "background"],
      ["soft-foreground", "background"],
      ["muted-foreground", "background"],
      ["soft-foreground", "muted"],
      ["foreground", "border"],
    ] as const) {
      assertContrast(
        `${front} on ${back}`,
        color(front, mode),
        color(back, mode),
        MIN_TEXT_CONTRAST
      );
    }
  });

  test(`underlines and focus rings are visible in ${mode} mode`, () => {
    for (const name of ["underline", "focus"]) {
      assertContrast(
        name,
        color(name, mode),
        color("background", mode),
        MIN_GRAPHIC_CONTRAST
      );
    }
  });

  test(`code is readable in ${mode} mode`, async () => {
    interface Theme {
      colors: Record<string, string>;
      tokenColors: {
        settings: { foreground?: string; background?: string };
      }[];
    }
    const name = find(
      readFileSync("astro.config.mjs", "utf-8"),
      new RegExp(`themes: \\{.*${mode}: "([^"]+)"`, "u")
    );
    // Use the copy of shiki that Astro renders the site with.
    const require = createRequire(import.meta.url);
    const shiki = createRequire(require.resolve("astro")).resolve("shiki");
    // oxlint-disable-next-line typescript/no-unsafe-assignment -- the resolved path has no types
    const {
      bundledThemes,
    }: { bundledThemes: Record<string, () => Promise<{ default: Theme }>> } =
      await import(shiki);
    const load = bundledThemes[name];
    assert.ok(load, `unknown code theme ${name}`);
    const { default: codeTheme } = await load();

    const used = new Set([
      codeTheme.colors["editor.foreground"],
      ...codeTheme.tokenColors
        .filter(({ settings }) => settings.background === undefined)
        .map(({ settings }) => settings.foreground),
    ]);
    for (const value of used) {
      if (value !== undefined) {
        assertContrast(
          `${value} in ${name}`,
          parseColor(value),
          color("muted", mode),
          MIN_TEXT_CONTRAST
        );
      }
    }
  });
}

test("the current page is not marked by color alone", () => {
  const rule = find(primitives, /&\[aria-current\] \{([^}]*)\}/u);
  const weight = resolve(find(rule, /font-weight: ([^;]+);/u));
  assert.notEqual(weight, token("weight-normal"));
});

test("side navigation stays above the top fade", () => {
  assert.ok(zIndex(contents) > zIndex(base), "table of contents");
  assert.ok(zIndex(backLink) > zIndex(base), "back link");
});

test("text sizes are consecutive steps of one ratio", () => {
  const steps: Record<string, number> = {
    "calc(1rem / var(--ratio))": -1,
    "1rem": 0,
    "calc(1rem * var(--ratio))": 1,
  };
  const exponents = [...tokens.matchAll(/--text-[\w-]+: ([^;]+);/gu)]
    .map(([, value = ""]) => {
      const power = /^calc\(1rem \* pow\(var\(--ratio\), (-?\d+)\)\)$/u.exec(
        value
      )?.[1];
      const exponent = power === undefined ? steps[value] : Number(power);
      assert.ok(exponent !== undefined, `${value} is off the type scale`);
      return exponent;
    })
    .toSorted((a, b) => a - b);

  const [first = 0] = exponents;
  assert.deepEqual(
    exponents,
    exponents.map((_, index) => first + index)
  );

  const smallest = REM * Number(token("ratio")) ** first;
  assert.ok(
    smallest >= MIN_TEXT_PX,
    `smallest text: ${smallest.toFixed(1)}px, minimum ${MIN_TEXT_PX}px`
  );
});

test("body, bold and heading text have different weights", () => {
  const weights = [
    find(base, /^body \{[^}]*?font-weight: ([^;]+);/mu),
    find(base, /^strong \{[^}]*?font-weight: ([^;]+);/mu),
    find(base, /^h1,\nh2,\nh3 \{[^}]*?font-weight: ([^;]+);/mu),
  ].map(resolve);
  assert.equal(new Set(weights).size, weights.length, weights.join(", "));
});

test("lines have a comfortable length", () => {
  const chars = px(token("width")) / AVERAGE_CHAR_PX;
  assert.ok(
    chars >= LINE_CHARS.min && chars <= LINE_CHARS.max,
    `about ${chars.toFixed(0)} characters, expected ${LINE_CHARS.min} to ${LINE_CHARS.max}`
  );
});

test("diagrams scroll instead of shrinking", () => {
  const picture = find(prose, /& > picture \{([\s\S]*?\})/u);
  assert.match(picture, /overflow-x: auto;/u);
  assert.match(picture, /& > img \{[^}]*flex-shrink: 0;/u);
  assert.match(picture, /& > img \{[^}]*max-width: none;/u);
});

test("side navigation only shows when it fits", () => {
  for (const [label, css, side] of [
    ["table of contents", contents, px(token("toc-width"))],
    ["back link", backLink, SITE_NAME_PX],
  ] as const) {
    assert.ok(
      breakpoint(css) >= requiredWidth(side),
      `${label}: shown from ${breakpoint(css)}px, needs ${requiredWidth(side)}px`
    );
  }
});

test("spacing comes from the scale", () => {
  const spacing =
    /(?<![\w-])(?:margin|padding|gap|row-gap|column-gap|scroll-margin|scroll-padding)(?:-[a-z-]+)?: [^;{}]*[1-9]\d*(?:rem|em|px)[^;{}]*/gu;
  const found = globSync("src/**/*.{css,astro}")
    .filter((path) => path !== "src/styles/tokens.css")
    .flatMap((path) =>
      [...readCss(path).matchAll(spacing)].map(([rule]) => `${path} ${rule}`)
    );
  assert.deepEqual(
    found.filter((rule) => !SPACING_EXCEPTIONS.has(rule)),
    []
  );
});

test("spacing grows from list items to sections", () => {
  const gaps = [
    find(prose, /& li \+ li \{\s*margin-top: ([^;]+);/u),
    find(primitives, /\.flow > \* \+ \* \{\s*margin-top: ([^;]+);/u),
    find(prose, /& > :is\(pre, picture\) \{\s*margin-block: ([^;]+);/u),
    find(prose, /& h2 \{\s*margin-top: ([^;]+);/u),
  ].map(px);
  for (const [index, gap] of gaps.entries()) {
    assert.ok(gap > (gaps[index - 1] ?? 0), `${gaps.join(", ")}px`);
  }
});
