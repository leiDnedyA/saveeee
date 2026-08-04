import "server-only";

import { db } from "./supabase";
import type { Fund, Friendship, Milestone, User } from "./types";

/** Every fund a user owns, oldest first. */
export async function listFunds(userId: string): Promise<Fund[]> {
  const { data, error } = await db()
    .from("funds")
    .select("id, user_id, label, amount, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);
  return ((data ?? []) as Fund[]).map((f) => ({ ...f, amount: Number(f.amount) }));
}

/** Total saved across every fund, for each of the given users. */
export async function savingsTotals(userIds: string[]): Promise<Map<string, number>> {
  const totals = new Map<string, number>(userIds.map((id) => [id, 0]));
  if (userIds.length === 0) return totals;

  const { data, error } = await db()
    .from("funds")
    .select("user_id, amount")
    .in("user_id", userIds);

  if (error) throw new Error(error.message);

  for (const row of (data ?? []) as { user_id: string; amount: number }[]) {
    totals.set(row.user_id, (totals.get(row.user_id) ?? 0) + Number(row.amount));
  }
  return totals;
}

export async function savingsTotal(userId: string): Promise<number> {
  return (await savingsTotals([userId])).get(userId) ?? 0;
}

async function usersById(ids: string[]): Promise<Map<string, User>> {
  if (ids.length === 0) return new Map();

  const { data, error } = await db()
    .from("users")
    .select("id, email, created_at")
    .in("id", ids);

  if (error) throw new Error(error.message);
  return new Map(((data ?? []) as User[]).map((u) => [u.id, u]));
}

async function friendshipRows(userId: string): Promise<Friendship[]> {
  const { data, error } = await db()
    .from("friendships")
    .select("id, requester_id, addressee_id, status, created_at")
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as Friendship[];
}

export type FriendRequest = { friendshipId: string; user: User };

export type FriendsView = {
  friends: User[];
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
};

/** Accepted friends plus pending requests in both directions. */
export async function listFriendsView(userId: string): Promise<FriendsView> {
  const rows = await friendshipRows(userId);
  const otherId = (r: Friendship) => (r.requester_id === userId ? r.addressee_id : r.requester_id);
  const users = await usersById(rows.map(otherId));

  const view: FriendsView = { friends: [], incoming: [], outgoing: [] };

  for (const row of rows) {
    const user = users.get(otherId(row));
    if (!user) continue;

    if (row.status === "accepted") {
      view.friends.push(user);
    } else if (row.addressee_id === userId) {
      view.incoming.push({ friendshipId: row.id, user });
    } else {
      view.outgoing.push({ friendshipId: row.id, user });
    }
  }

  view.friends.sort((a, b) => a.email.localeCompare(b.email));
  return view;
}

/** Just the accepted friends, sorted by email. */
export async function listFriends(userId: string): Promise<User[]> {
  return (await listFriendsView(userId)).friends;
}

export async function areFriends(a: string, b: string): Promise<boolean> {
  const { data, error } = await db()
    .from("friendships")
    .select("id")
    .eq("status", "accepted")
    .or(
      `and(requester_id.eq.${a},addressee_id.eq.${b}),and(requester_id.eq.${b},addressee_id.eq.${a})`,
    )
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data !== null;
}

export type MilestoneView = Milestone & {
  /** The friend on the other side of the milestone. */
  counterpart: User;
  /** Current savings of whoever has to hit the target. */
  saved: number;
  reached: boolean;
};

async function milestoneViews(
  rows: Milestone[],
  counterpartKey: "proposer_id" | "recipient_id",
): Promise<MilestoneView[]> {
  const users = await usersById(rows.map((m) => m[counterpartKey]));
  const totals = await savingsTotals([...new Set(rows.map((m) => m.recipient_id))]);

  return rows.flatMap((row) => {
    const counterpart = users.get(row[counterpartKey]);
    if (!counterpart) return [];

    const target = Number(row.target_amount);
    const saved = totals.get(row.recipient_id) ?? 0;
    return [{ ...row, target_amount: target, counterpart, saved, reached: saved >= target }];
  });
}

/** Milestones friends have proposed for the signed-in user. */
export async function milestonesForMe(userId: string): Promise<MilestoneView[]> {
  const { data, error } = await db()
    .from("milestones")
    .select("id, proposer_id, recipient_id, target_amount, reward, created_at")
    .eq("recipient_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return milestoneViews((data ?? []) as Milestone[], "proposer_id");
}

/** Milestones the signed-in user has proposed for their friends. */
export async function milestonesForFriends(userId: string): Promise<MilestoneView[]> {
  const { data, error } = await db()
    .from("milestones")
    .select("id, proposer_id, recipient_id, target_amount, reward, created_at")
    .eq("proposer_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return milestoneViews((data ?? []) as Milestone[], "recipient_id");
}
