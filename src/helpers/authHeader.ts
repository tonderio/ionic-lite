const CORE_API_PATH = "/transactions/v1";
const PUBLIC_KEY_V2_PREFIX = "pk_";
// The core refuses a browser credential's payment creation unless X-App-Origin names a first-party client (sdk/*).
export const SDK_APP_ORIGIN = "sdk/ionic";

function isCoreApiUrl(url: string): boolean {
  try {
    const { pathname } = new URL(url);
    return pathname === CORE_API_PATH || pathname.startsWith(`${CORE_API_PATH}/`);
  } catch {
    return false;
  }
}

function isBearerCall(apiKey: string, url: string): boolean {
  return apiKey.startsWith(PUBLIC_KEY_V2_PREFIX) && isCoreApiUrl(url);
}

/**
 * Authorization header value for a call authenticated with the merchant's API key.
 * `url` is the final request URL: the core base URL is only a host. The core accepts a v2 public key (pk_) only as a Bearer credential; every other
 * destination, and every v1 key, keeps the monolith's Token scheme.
 */
export function authorizationHeader(apiKey: string, url: string): string {
  return isBearerCall(apiKey, url)
    ? `Bearer ${apiKey}`
    : `Token ${apiKey}`;
}

/** Authentication headers of a call made with the merchant's API key. */
export function apiKeyHeaders(apiKey: string, url: string): Record<string, string> {
  return {
    Authorization: authorizationHeader(apiKey, url),
    ...(isBearerCall(apiKey, url) ? { "X-App-Origin": SDK_APP_ORIGIN } : {}),
  };
}
