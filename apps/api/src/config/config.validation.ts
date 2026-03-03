import * as Joi from 'joi';

export const configValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  PORT: Joi.number().default(3000),
  DATABASE_URL: Joi.string().required(),
  JWT_SECRET: Joi.string().min(32).required(),
  JWT_ACCESS_EXPIRES_IN: Joi.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('30d'),
  GOOGLE_CLIENT_ID: Joi.string().optional(),
  REDIS_URL: Joi.string().default('redis://localhost:6379'),
  CORS_ORIGINS: Joi.string().default('capacitor://localhost,http://localhost,http://localhost:5173'),
});
