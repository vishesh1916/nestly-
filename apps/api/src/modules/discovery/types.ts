import type { GeoPoint, LifestyleKey } from "@nestly/shared";

export interface CandidateRow {
  id: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  verificationStatus: "EMAIL_VERIFIED" | "ID_VERIFIED";
  budgetMin: number;
  budgetMax: number;
  moveInDate: Date;
  leaseMonths: number;
  cleanliness: number;
  sleepSchedule: number;
  guestFrequency: number;
  noiseTolerance: number;
  wfhDays: number;
  temperaturePref: number;
  cookingFrequency: number;
  sharedMeals: number;
  smoker: boolean;
  petsAllowed: boolean;
  distanceKm: number;
  lat: number;
  lng: number;
}

export type MyProfileRow = Record<LifestyleKey, number> & {
  userId: string;
  budgetMin: number;
  budgetMax: number;
  location: GeoPoint | null;
};

export interface DiscoveryRepository {
  findMyProfile(userId: string): Promise<MyProfileRow | null>;
  /**
   * Applies every Stage 1 hard filter in SQL (PostGIS): budget overlap, move-in
   * window, lease overlap, 25 km radius, dealbreakers, and the exclusion list
   * (self, blocked both ways, already swiped, paused, unverified, no avatar).
   */
  findCandidates(userId: string, scanLimit: number): Promise<CandidateRow[]>;
}
