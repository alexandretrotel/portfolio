export const JSON_LD_CONTEXT = "https://schema.org";

export const SITE = {
  url: "https://www.alexandretrotel.org",
  name: "Alexandre Trotel",
  title: "Alexandre Trotel | Backend engineer at Tengo",
  description: "Alexandre Trotel, backend engineer at Tengo (HX23).",
  twitter: "@alexandretrotel",
  jobTitle: "Backend engineer",
  sameAs: [
    "https://github.com/alexandretrotel",
    "https://x.com/alexandretrotel",
  ],
} as const;

export const FOOTER_LINKS = [
  { name: "GitHub", url: "https://github.com/alexandretrotel" },
  { name: "X", url: "https://x.com/alexandretrotel" },
] as const;
