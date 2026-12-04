export const USER_ROLES = ['BUSINESS_OWNER', 'INVESTOR', 'ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const KENYA_COASTAL_COUNTIES = [
  'Mombasa',
  'Kwale',
  'Kilifi',
  'Tana River',
  'Lamu',
  'Taita-Taveta',
] as const;
export type KenyaCoastalCounty = (typeof KENYA_COASTAL_COUNTIES)[number];

export const BUSINESS_STAGES = ['IDEA', 'EARLY', 'GROWTH', 'ESTABLISHED'] as const;
export type BusinessStage = (typeof BUSINESS_STAGES)[number];

export const RECORD_TYPES = ['SALE', 'EXPENSE', 'OPERATIONAL', 'INVENTORY'] as const;
export type RecordType = (typeof RECORD_TYPES)[number];

export const VISIBILITY_LEVELS = ['PRIVATE', 'DISCOVERABLE'] as const;
export type VisibilityLevel = (typeof VISIBILITY_LEVELS)[number];

export const SHARE_GRANT_SCOPES = [
  'FINANCIAL_SUMMARY',
  'OPERATIONAL_METRICS',
  'FUNDING_NEEDS',
  'CONTACT_DETAILS',
  'READINESS_REPORT',
] as const;
export type ShareGrantScope = (typeof SHARE_GRANT_SCOPES)[number];

export const CONNECTION_STATUSES = ['PENDING', 'ACCEPTED', 'DECLINED', 'WITHDRAWN'] as const;
export type ConnectionStatus = (typeof CONNECTION_STATUSES)[number];

