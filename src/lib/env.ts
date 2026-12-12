// Safe server-side environment variable reader
// Follows consider.md: Zero Secret Leakage. Never exposes secrets to client or logs.

export interface ServerEnv {
  aiApiKey: string;
}

export function getServerEnv(): ServerEnv {
  // Ensure this function is only executed on the server side
  if (typeof window !== 'undefined') {
    throw new Error('Security Violation: getServerEnv must never be invoked on the client side.');
  }

  const aiApiKey = process.env.AI_API_KEY;

  return {
    aiApiKey: aiApiKey || '',
  };
}

export function isAiJudgeConfigured(): boolean {
  if (typeof window !== 'undefined') return false;
  return Boolean(process.env.AI_API_KEY && process.env.AI_API_KEY.trim().length > 0);
}

// Public origin used in auth email links and the MCP endpoint. The localhost fallback is for development only:
// in production a missing value logs a clear error and throws, so no email is ever sent with a localhost link.
export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/$/, '');
  if (process.env.NODE_ENV === 'production') {
    console.error('NEXT_PUBLIC_SITE_URL is not set. Set it to the deployed origin (for example https://example.com); auth emails are blocked until it is set.');
    throw new Error('Account emails are not available right now. Please try again later.');
  }
  return 'http://localhost:3002';
}
