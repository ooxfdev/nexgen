export function isTrustedMutationOrigin(
  headers: Headers,
  requestOrigin: string
): boolean {
  let expectedOrigin: string;
  try {
    expectedOrigin = new URL(requestOrigin).origin;
  } catch {
    return false;
  }

  const origin = headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).origin === expectedOrigin;
    } catch {
      return false;
    }
  }

  const fetchSite = headers.get("sec-fetch-site");
  if (fetchSite) {
    return fetchSite === "same-origin";
  }

  // Non-browser clients may omit both headers. Browser session cookies remain
  // SameSite=Lax, while modern cross-site browser mutations carry Origin or
  // Sec-Fetch-Site and are rejected above.
  return true;
}
