export interface ApiEnv {
  DB: D1Database;
  AI: Ai;
  EMAIL?: SendEmail;
  EMAIL_FROM?: string;
  TRANSCRIBE_LIMITER?: RateLimit;
  AUTH_LIMITER?: RateLimit;
  APP_ORIGIN?: string;
  BETTER_AUTH_URL?: string;
  BETTER_AUTH_SECRET?: string;
  TURNSTILE_SECRET_KEY?: string;
  POLAR_SERVER?: string;
  POLAR_ACCESS_TOKEN?: string;
  POLAR_WEBHOOK_SECRET?: string;
  POLAR_PRO_PRODUCT_ID?: string;
  ADMIN_EMAILS?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
}
