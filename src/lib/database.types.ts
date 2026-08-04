// Hand-written to mirror supabase/schema.sql. Keep the two in sync.

type Table<Row, Insert> = {
  Row: Row;
  Insert: Insert;
  Update: Partial<Insert>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      users: Table<
        { id: string; email: string; password_hash: string; created_at: string },
        { id?: string; email: string; password_hash: string; created_at?: string }
      >;
      funds: Table<
        {
          id: string;
          user_id: string;
          label: string;
          amount: number;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          label: string;
          // numeric columns are sent as strings to avoid float rounding.
          amount: number | string;
          created_at?: string;
        }
      >;
      friendships: Table<
        {
          id: string;
          requester_id: string;
          addressee_id: string;
          status: "pending" | "accepted";
          created_at: string;
        },
        {
          id?: string;
          requester_id: string;
          addressee_id: string;
          status?: "pending" | "accepted";
          created_at?: string;
        }
      >;
      milestones: Table<
        {
          id: string;
          proposer_id: string;
          recipient_id: string;
          target_amount: number;
          reward: string;
          created_at: string;
        },
        {
          id?: string;
          proposer_id: string;
          recipient_id: string;
          target_amount: number | string;
          reward: string;
          created_at?: string;
        }
      >;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
