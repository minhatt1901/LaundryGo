import dotenv from 'dotenv';

dotenv.config();

export interface AppEnv {
  PORT: number;
  DATABASE_URL: string;
  JWT_SECRET: string;
  ENABLE_DEMO_AUTH: boolean;
  FRONTEND_URL: string;
}

export function getEnv(): AppEnv {
  return {
    PORT: Number(process.env.PORT ?? 4000),
    DATABASE_URL:
      process.env.DATABASE_URL ??
      'postgresql://postgres:postgres@localhost:5432/laundrygo?schema=public',
    JWT_SECRET: process.env.JWT_SECRET ?? 'laundrygo-dev-secret-change-me',
    ENABLE_DEMO_AUTH: process.env.ENABLE_DEMO_AUTH === 'true',
    FRONTEND_URL: process.env.FRONTEND_URL ?? 'http://localhost:3000',
  };
}

export const env = getEnv();
