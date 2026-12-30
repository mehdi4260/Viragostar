interface SeoOptions {
  title: string;
  description: string;
  path?: string;
  type?: "website" | "article";
  image?: string;
  jsonLd?: Record<string, unknown>;
}

function setMetaTag(attr: "name" | "property", key: string, content: string): void {
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function setCanonical(url: string): void {
  let el = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    document.head.appendChild(el);
  }
  el.setAttribute("href", url);
}

export function applySeo({ title, description, path, type = "website", image, jsonLd }: SeoOptions): void {
  const safeTitle = title.trim();
  const safeDescription = description.trim().slice(0, 160);
  const canonicalUrl = `${window.location.origin}${path ?? window.location.pathname}`;
  const ogImage = image
    ? image.startsWith("http")
      ? image
      : `${window.location.origin}${image}`
    : `${window.location.origin}/assets/aistudio/ViraGostar_Logo_618e4b9b.png`;

  document.title = safeTitle;
  setMetaTag("name", "description", safeDescription);
  setMetaTag("property", "og:title", safeTitle);
  setMetaTag("property", "og:description", safeDescription);
  setMetaTag("property", "og:type", type);
  setMetaTag("property", "og:url", canonicalUrl);
  setMetaTag("property", "og:site_name", "نشریه ویراگستر");
  setMetaTag("property", "og:image", ogImage);
  setMetaTag("name", "twitter:card", "summary_large_image");
  setMetaTag("name", "twitter:title", safeTitle);
  setMetaTag("name", "twitter:description", safeDescription);
  setMetaTag("name", "twitter:image", ogImage);
  setCanonical(canonicalUrl);

  const scriptId = "viragostar-dynamic-jsonld";
  let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
  if (jsonLd) {
    if (!scriptEl) {
      scriptEl = document.createElement("script");
      scriptEl.id = scriptId;
      scriptEl.type = "application/ld+json";
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify({
      "@context": "https://schema.org",
      ...jsonLd,
    });
  } else if (scriptEl) {
    scriptEl.remove();
  }
}
