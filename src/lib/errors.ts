export const SERVICE_UNAVAILABLE_MESSAGE =
  'Service is temporarily unavailable right now. Please try again later.';

const UNAVAILABLE_STATUSES = new Set([0, 500, 502, 503, 504, 520, 521, 522, 523, 524, 540]);

const UNAVAILABLE_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EAI_AGAIN',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_SOCKET',
  '57P01',
  '57P02',
  '57P03',
  '08000',
  '08001',
  '08003',
  '08004',
  '08006',
]);

const UNAVAILABLE_MESSAGE_PATTERNS = [
  'fetch failed',
  'failed to fetch',
  'networkerror',
  'network error',
  'network request failed',
  'econnrefused',
  'econnreset',
  'etimedout',
  'enotfound',
  'project is paused',
  'database is paused',
  'service unavailable',
  'bad gateway',
  'gateway timeout',
  'unexpected token',
  'is not valid json',
  'socket hang up',
  'timeout',
];

const PLACEHOLDER_MESSAGES = new Set(['', '{}', '[]', 'null', 'undefined', 'none', '<none>', '[object object]']);

type ErrorLike = {
  name?: unknown;
  code?: unknown;
  status?: unknown;
  statusCode?: unknown;
  message?: unknown;
  cause?: unknown;
};

function asErrorLike(error: unknown): ErrorLike | null {
  if (!error || typeof error !== 'object') return null;
  return error as ErrorLike;
}

function getRawMessage(error: unknown): string {
  if (typeof error === 'string') return error.trim();
  const err = asErrorLike(error);
  if (!err) return '';
  return typeof err.message === 'string' ? err.message.trim() : '';
}

export function isPlaceholderMessage(message: string): boolean {
  return PLACEHOLDER_MESSAGES.has(message.trim().toLowerCase());
}

export function isSensitiveMessage(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('apikey') ||
    lower.includes('api_key') ||
    lower.includes('api key') ||
    lower.includes('service_role') ||
    lower.includes('authorization') ||
    lower.includes('bearer ') ||
    lower.includes('postgres://') ||
    lower.includes('postgresql://') ||
    lower.includes('secret=') ||
    lower.includes('secret:') ||
    lower.includes('client_secret') ||
    lower.includes('password=') ||
    lower.includes('password:') ||
    lower.includes('token=') ||
    lower.includes('access_token') ||
    lower.includes('refresh_token') ||
    /\beyj[a-z0-9_-]{10,}/i.test(message)
  );
}

export function isServiceUnavailableError(error: unknown): boolean {
  const err = asErrorLike(error);
  const message = getRawMessage(error).toLowerCase();

  if (err) {
    if (err.name === 'AuthRetryableFetchError' || err.name === 'FetchError') {
      return true;
    }

    const status = typeof err.status === 'number' ? err.status : typeof err.statusCode === 'number' ? err.statusCode : null;
    if (status !== null && UNAVAILABLE_STATUSES.has(status)) {
      return true;
    }

    const code = typeof err.code === 'string' ? err.code.toUpperCase() : '';
    if (code && UNAVAILABLE_CODES.has(code)) {
      return true;
    }

    if (err.cause && isServiceUnavailableError(err.cause)) {
      return true;
    }
  }

  if (err && isPlaceholderMessage(message)) {
    // Empty/placeholder error payloads like ``, `{}` or `none` from a failed gateway/auth call
    return true;
  }

  return UNAVAILABLE_MESSAGE_PATTERNS.some((pattern) => message.includes(pattern));
}

export function formatAuthError(error: unknown, fallback: string): string {
  const err = asErrorLike(error);
  const code = typeof err?.code === 'string' ? err.code : '';

  if (code === 'email_not_confirmed') return 'Check your email and confirm your address before signing in.';
  if (code === 'invalid_credentials') return 'That email and password combination was not recognized.';
  if (code === 'weak_password') return 'Choose a stronger password and try again.';
  if (code === 'user_already_exists') return 'An account may already exist for this email. Try signing in or resetting your password.';
  if (code === 'over_email_send_rate_limit') return 'Too many email requests. Wait a little and try again.';
  if (code === 'same_password') return 'Choose a password you have not used before.';
  if (code === 'email_address_invalid') return 'Enter a valid email address.';
  if (code === 'signup_disabled') return 'Sign-ups are currently disabled.';

  if (isServiceUnavailableError(error)) {
    return SERVICE_UNAVAILABLE_MESSAGE;
  }

  const message = getRawMessage(error);
  if (message && !isPlaceholderMessage(message) && !isSensitiveMessage(message)) {
    return message;
  }

  return fallback;
}

export function apiErrorPayload(
  error: unknown,
  fallback: string,
  defaultStatus = 500
): { body: { error: string }; status: number } {
  if (isServiceUnavailableError(error)) {
    return {
      body: { error: SERVICE_UNAVAILABLE_MESSAGE },
      status: 503,
    };
  }

  return {
    body: { error: fallback },
    status: defaultStatus,
  };
}

export async function readJsonSafely(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const text = await response.text();
    if (!text) return null;
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function responseErrorMessage(
  body: Record<string, unknown> | null,
  status: number,
  fallback: string
): string {
  const msg = typeof body?.error === 'string' ? body.error.trim() : '';
  if (msg && !isPlaceholderMessage(msg)) {
    return msg;
  }
  if (UNAVAILABLE_STATUSES.has(status)) {
    return SERVICE_UNAVAILABLE_MESSAGE;
  }
  return fallback;
}

const TECHNICAL_CLIENT_PATTERNS = [
  'load failed',
  'unexpected token',
  'unexpected end of json',
  'json.parse',
  'typeerror',
  'syntaxerror',
  'referenceerror',
  'aborterror',
  'the operation was aborted',
  'networkerror',
  'failed with status',
  'cannot read properties of',
  'cannot set properties of',
  'is not a function',
  'invalid input syntax',
  'duplicate key value',
  'violates unique constraint',
  'violates foreign key',
  'infinite recursion',
  'relation "',
  'column "',
  'function "',
  'permission denied for',
  'jwt expired',
  'pgrst',
  'sqlstate',
];

export function humanizeClientError(error: unknown, fallback: string): string {
  if (isServiceUnavailableError(error)) {
    return SERVICE_UNAVAILABLE_MESSAGE;
  }

  const message = getRawMessage(error);
  if (!message || isPlaceholderMessage(message) || isSensitiveMessage(message)) {
    return fallback;
  }

  const lower = message.toLowerCase();
  if (TECHNICAL_CLIENT_PATTERNS.some((pattern) => lower.includes(pattern))) {
    return fallback;
  }

  return message;
}
