export function normalizeOrigin(value: string | null): string | null {
  if (!value) return null;

  try {
    const url = new URL(value);
    if (
      (url.protocol !== "https:" && url.protocol !== "http:") ||
      url.origin === "null" ||
      url.username ||
      url.password ||
      (url.protocol === "http:" &&
        url.hostname !== "localhost" &&
        url.hostname !== "127.0.0.1")
    ) {
      return null;
    }

    return url.origin;
  } catch {
    return null;
  }
}

export function getAllowedCorsOrigin(
  requestOrigin: string | null,
  appBaseUrl: string | null,
): string | null {
  const allowedOrigin = normalizeOrigin(appBaseUrl);
  const normalizedRequestOrigin = normalizeOrigin(requestOrigin);

  return normalizedRequestOrigin === allowedOrigin
    ? normalizedRequestOrigin
    : null;
}

export function createPaymentReturnUrl(
  appUrl: URL,
  orderId: string,
): URL {
  const returnUrl = new URL(appUrl.pathname, appUrl.origin);
  returnUrl.searchParams.set("payment", "return");
  returnUrl.searchParams.set("order_id", orderId);
  return returnUrl;
}
