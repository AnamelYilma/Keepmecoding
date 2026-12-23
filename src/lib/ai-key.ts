// A user's own Gemini key. It lives only in their browser and travels in this header, never in a URL or body.
// The server uses it for that one request and must never store or log it.
export const USER_AI_KEY_HEADER = 'x-user-ai-key';
export const FREE_DAILY_CHECKS = 20;

export function isAiKeyFormat(value: string): boolean {
  return /^[A-Za-z0-9._-]{20,200}$/.test(value);
}

/** True when Google refused the key itself, not the request. */
export function isRejectedKey(status: number, body: string): boolean {
  return status === 401 || status === 403 || (status === 400 && body.includes('API_KEY_INVALID'));
}
