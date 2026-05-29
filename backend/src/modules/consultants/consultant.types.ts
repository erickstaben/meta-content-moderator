/** API-compatible shape while migrating to multi-tenant licensed profiles. */
export interface ConsultantRecord {
  id: string;
  instagram_user_id: string;
  instagram_username: string;
  access_token: string;
  refresh_token?: string | null;
  expires_at?: Date | null;
  created_at: Date;
  updated_at: Date;
}
