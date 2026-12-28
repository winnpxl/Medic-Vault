export type CredentialStatus = 'missing' | 'pending' | 'verified' | 'expired' | 'suspended' | 'rejected';

export interface PracticeSummary {
  id: string;
  name: string;
  institutionActive: boolean;
  membership: 'none' | 'active' | 'suspended';
  assigned: boolean;
  eligible: boolean;
}

export interface ProfessionalProfile {
  credential: CredentialStatus;
  expiresAt: string | null;
  practices: PracticeSummary[];
  checkedAt: string;
}
