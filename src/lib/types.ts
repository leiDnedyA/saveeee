export type User = {
  id: string;
  email: string;
  created_at: string;
};

export type Fund = {
  id: string;
  user_id: string;
  label: string;
  amount: number;
  created_at: string;
};

export type FriendshipStatus = "pending" | "accepted";

export type Friendship = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: FriendshipStatus;
  created_at: string;
};

export type Milestone = {
  id: string;
  proposer_id: string;
  recipient_id: string;
  target_amount: number;
  reward: string;
  created_at: string;
};
