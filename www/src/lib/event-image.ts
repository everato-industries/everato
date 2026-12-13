/**
 * Returns a clean editorial SVG data-URI fallback cover image when an event
 * has no banner URL or when the remote image fails to load.
 */
export function getFallbackBannerDataUrl(title = "Everato Event"): string {
    const safeTitle = title
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .slice(0, 36);

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#143326"/>
      <stop offset="100%" stop-color="#1b4332"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#g)"/>
  <circle cx="1020" cy="120" r="180" fill="#2d6a4f" opacity="0.35"/>
  <circle cx="180" cy="540" r="220" fill="#d97706" opacity="0.14"/>
  <rect x="72" y="72" width="1056" height="486" rx="24" fill="none" stroke="#2d6a4f" stroke-width="2"/>
  <text x="110" y="150" fill="#fbbf24" font-family="monospace" font-size="22" letter-spacing="4">EVERATO EVENT</text>
  <text x="110" y="340" fill="#faf8f5" font-family="Georgia, serif" font-size="54" font-weight="bold">${safeTitle}</text>
  <text x="110" y="400" fill="#b7c7be" font-family="sans-serif" font-size="24">Curated gatherings, workshops, and live experiences</text>
</svg>`;

    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function resolveEventBanner(
    bannerUrl?: string | null,
    title?: string,
): string {
    if (bannerUrl && bannerUrl.trim() !== "") {
        return bannerUrl;
    }
    return getFallbackBannerDataUrl(title);
}
