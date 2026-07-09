/** Public API shape (no tokens exposed). */
export interface ConsultantRecord {
  id: string;
  instagram_user_id: string;
  instagram_username: string;
  connection_status: string;
  expires_at?: Date | null;
  last_synced_at?: Date | null;
  created_at: Date;
  updated_at: Date;
}
