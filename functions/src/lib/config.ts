/** Must match AppConfig.functionsRegion in the Flutter app. */
export const REGION = "us-central1";

/** Default usage limits applied to new organisations (plans come later). */
export const DEFAULT_USAGE_LIMITS = { maxMembers: 25, maxLeads: 5000 };

/** Invitation lifetime. */
export const INVITATION_TTL_DAYS = 7;

/** Max organisations a single user may create (abuse protection). */
export const MAX_ORGS_PER_USER = 10;
