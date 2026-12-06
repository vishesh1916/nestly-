export const SESSION_STORAGE_KEY = "nestly.session";

export interface AuthResponse {
  user: {
    id: string;
    email: string | null;
    displayName: string;
    verificationStatus: string;
    isAdmin: boolean;
    isPaused: boolean;
  };
  csrfToken: string;
  /** Phase 1: dev mode echoes the OTP so local login works without SMTP. */
  devCode?: string;
  profileComplete: boolean;
}
