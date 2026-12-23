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

export const JSON_LD_CONTEXT = "https://schema.org";

export const PROFILE_PAGE_JSON_LD = {
  "@context": JSON_LD_CONTEXT,
  "@type": "ProfilePage",
  url: SITE.url,
  mainEntity: {
    "@type": "Person",
    name: SITE.name,
    jobTitle: SITE.jobTitle,
    worksFor: {
      "@type": "Organization",
      name: "Tengo",
      url: "https://tengo.cc",
    },
    description: SITE.description,
    url: SITE.url,
    sameAs: SITE.sameAs,
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: ["main > header p"],
    },
  },
};

export const WEBSITE_JSON_LD = {
  "@context": JSON_LD_CONTEXT,
  "@type": "WebSite",
  name: SITE.name,
  url: SITE.url,
  author: {
    "@type": "Person",
    name: SITE.name,
  },
};
