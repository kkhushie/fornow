import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';

const client = new OAuth2Client(env.googleClientId);

/**
 * Verifies a Google "ID token" (the `credential` the Sign in with Google
 * button returns) and checks it was issued for this app and for a verified
 * address on the campus domain. Throws ApiError on any failure, so callers
 * can just await this and trust what comes back.
 *
 * Returns { googleId, email, name, picture }.
 */
export async function verifyCampusGoogleToken(credential) {
  let payload;
  try {
    const ticket = await client.verifyIdToken({ idToken: credential, audience: env.googleClientId });
    payload = ticket.getPayload();
  } catch {
    throw ApiError.unauthorized('Could not verify your Google sign-in. Please try again.');
  }

  const email = (payload.email || '').toLowerCase();
  const domain = `@${env.allowedEmailDomain}`.toLowerCase();
  if (!payload.email_verified || !email.endsWith(domain)) {
    throw ApiError.forbidden(`Sign-in is restricted to ${env.allowedEmailDomain} campus accounts.`);
  }

  return {
    googleId: payload.sub,
    email,
    name: payload.name || email.split('@')[0],
    picture: payload.picture || '',
  };
}
