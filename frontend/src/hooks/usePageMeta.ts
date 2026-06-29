import { useEffect } from "react";

const DEFAULT_TITLE = "Aaysha Collections | Premium Women's Fashion";
const BRAND = "Aaysha Collections";
const DEFAULT_DESCRIPTION =
  "Aaysha Collections offers premium modern women's fashion with refined silhouettes and elevated essentials.";

function upsertMeta(attribute: "name" | "property", key: string, content: string): void {
  const existing = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}='${key}']`);
  if (existing) {
    existing.setAttribute("content", content);
    return;
  }
  const meta = document.createElement("meta");
  meta.setAttribute(attribute, key);
  meta.setAttribute("content", content);
  document.head.appendChild(meta);
}

export function usePageMeta(title?: string, description?: string): void {
  useEffect(() => {
    const nextTitle = title ? `${title} | ${BRAND}` : DEFAULT_TITLE;
    const nextDescription = description?.trim() || DEFAULT_DESCRIPTION;

    document.title = nextTitle;
    upsertMeta("property", "og:title", nextTitle);
    upsertMeta("name", "twitter:title", nextTitle);

    upsertMeta("name", "description", nextDescription);
    upsertMeta("property", "og:description", nextDescription);
    upsertMeta("name", "twitter:description", nextDescription);
  }, [title, description]);
}
