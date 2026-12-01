import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const required = (name, fallback) => {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

const nodeEnv = process.env.NODE_ENV || 'development';

export const env = {
  nodeEnv,
  isProd: nodeEnv === 'production',
  isTest: nodeEnv === 'test',
  port: Number(process.env.PORT) || 5001,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/fornow',
  jwtSecret: required('JWT_SECRET', nodeEnv === 'production' ? undefined : 'dev-only-insecure-secret-change-me'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  // OAuth client ID from Google Cloud Console; used to verify the ID token
  // Google sends after a user signs in. Not a secret — safe to also expose
  // to the client as VITE_GOOGLE_CLIENT_ID. The dev fallback is never valid,
  // so Google sign-in will simply fail until a real client ID is configured
  // (the in-test auth bypass route never calls Google, so tests don't need one).
  googleClientId: required(
    'GOOGLE_CLIENT_ID',
    nodeEnv === 'production' ? undefined : 'dev-placeholder.apps.googleusercontent.com'
  ),
  // Only @ this domain may sign in — keeps the app restricted to campus accounts.
  allowedEmailDomain: process.env.ALLOWED_EMAIL_DOMAIN || 'dau.ac.in',
  // All listings and users belong to this single campus location.
  campusLocation: process.env.CAMPUS_LOCATION || 'DAIICT',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  // Platform service fee as a fraction of the rental price (0.05 = 5%).
  serviceFeeRate: Number(process.env.SERVICE_FEE_RATE ?? 0.05),
  // Time zone used to decide what "today" means for rental dates.
  timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
};
