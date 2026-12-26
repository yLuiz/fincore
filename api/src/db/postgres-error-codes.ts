// https://www.postgresql.org/docs/current/errcodes-appendix.html
export const PostgresErrorCode = {
  UniqueViolation: '23505',
  ForeignKeyViolation: '23503',
  NotNullViolation: '23502',
} as const;
