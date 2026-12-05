import { pino } from 'pino';

// Never log credentials, tokens, signed URLs or transcripts.
export const logger = pino({
  level: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === 'test' ? 'silent' : 'info'),
  redact: {
    paths: [
      'req.headers.authorization', 'req.headers.cookie', 'headers.authorization',
      '*.password', '*.newPassword', '*.passwordHash', '*.token', '*.refreshToken',
      '*.apiKey', '*.key', '*.url', '*.signedUrl', '*.transcript', '*.fullText',
    ],
    censor: '[redacted]',
  },
});
