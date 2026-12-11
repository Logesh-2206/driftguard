import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/driftguard',
  mongoTestUri: process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/driftguard_test',
  jwtSecret: process.env.JWT_SECRET || 'driftguard-dev-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
};
