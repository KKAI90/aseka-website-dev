// Fixed values so no test ever falls back to the hardcoded default JWT secret or needs a
// real database/mail account. Prisma and the mailer transport are mocked per test file.
process.env.JWT_SECRET = "test-jwt-secret-not-for-production";
process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
process.env.GMAIL_USER = "test@example.com";
process.env.GMAIL_APP_PASSWORD = "test";
