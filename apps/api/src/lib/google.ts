import { createRemoteJWKSet, jwtVerify } from "jose";
import { errors } from "./errors";

/**
 * Google Identity Services verifier.
 *
 * The browser gets a signed ID token from Google (`credential`), and the API
 * verifies it locally against Google's published JWKS — no extra dependency, no
 * client secret, and no round trip to Google on the request path beyond the
 * cached key set. The audience must be our OAuth client id, and the issuer must
 * be Google, so a token minted for another site can never open a session here.
 */
const GOOGLE_JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

export interface GoogleIdentity {
  email: string;
  name: string | null;
}

export interface GoogleTokenVerifier {
  verify(credential: string): Promise<GoogleIdentity>;
}

export function createGoogleTokenVerifier(clientId: string): GoogleTokenVerifier {
  return {
    async verify(credential) {
      let payload: Record<string, unknown>;
      try {
        const verified = await jwtVerify(credential, GOOGLE_JWKS, {
          issuer: GOOGLE_ISSUERS,
          audience: clientId,
        });
        payload = verified.payload as Record<string, unknown>;
      } catch {
        throw errors.unauthenticated("Google sign-in could not be verified. Try again.");
      }

      const email = typeof payload.email === "string" ? payload.email.toLowerCase() : null;
      const emailVerified = payload.email_verified === true || payload.email_verified === "true";
      if (!email || !emailVerified) {
        throw errors.unauthenticated("Your Google account has no verified email address.");
      }

      return {
        email,
        name: typeof payload.name === "string" ? payload.name : null,
      };
    },
  };
}
