"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  createSession,
  destroySession,
  hashPassword,
  normalizeEmail,
  requireUser,
  verifyPassword,
} from "./auth";
import { areFriends } from "./data";
import { db } from "./supabase";

/** `ok` lets a client form know to clear its inputs; `error` is shown inline. */
export type FormState = { error: string; ok?: never } | { ok: true; error?: never } | null;

const MIN_PASSWORD_LENGTH = 8;

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

// Auth ------------------------------------------------------------------

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");

  if (!isEmail(email)) return { error: "Enter a valid email address." };
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` };
  }

  const { data: existing } = await db()
    .from("users")
    .select("id")
    .eq("email", email)
    .maybeSingle();

  if (existing) return { error: "That email is already registered." };

  const { data, error } = await db()
    .from("users")
    .insert({ email, password_hash: await hashPassword(password) })
    .select("id")
    .single();

  // Racing signups collide on the unique index rather than the check above.
  if (error) {
    return { error: error.code === "23505" ? "That email is already registered." : error.message };
  }

  await createSession((data as { id: string }).id);
  redirect("/funds");
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");

  const { data } = await db()
    .from("users")
    .select("id, password_hash")
    .eq("email", email)
    .maybeSingle();

  const user = data as { id: string; password_hash: string } | null;
  // Same message either way, so this doesn't confirm which emails exist.
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return { error: "Incorrect email or password." };
  }

  await createSession(user.id);
  redirect("/funds");
}

export async function signOut(): Promise<void> {
  await destroySession();
  redirect("/");
}

// Funds -----------------------------------------------------------------

export async function addFund(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const label = String(formData.get("label") ?? "").trim();
  const amount = Number(String(formData.get("amount") ?? "").trim());

  if (!label) return { error: "Give the fund a label." };
  if (!Number.isFinite(amount) || amount < 0) return { error: "Enter an amount of $0 or more." };

  const { error } = await db()
    .from("funds")
    .insert({ user_id: user.id, label, amount: amount.toFixed(2) });

  if (error) return { error: error.message };

  revalidatePath("/funds");
  return { ok: true };
}

export async function updateFundAmount(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const amount = Number(String(formData.get("amount") ?? "").trim());

  if (!Number.isFinite(amount) || amount < 0) return { error: "Enter an amount of $0 or more." };

  // Scoping the update by user_id is what stops one user editing another's fund.
  const { data, error } = await db()
    .from("funds")
    .update({ amount: amount.toFixed(2) })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) return { error: error.message };
  // No row came back, so it was removed (or never yours) since the page rendered.
  if (!data) return { error: "That fund no longer exists." };

  revalidatePath("/funds");
  return { ok: true };
}

export async function removeFund(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");

  // Scoping the delete by user_id is what stops one user deleting another's fund.
  await db().from("funds").delete().eq("id", id).eq("user_id", user.id);

  revalidatePath("/funds");
}

// Friends ---------------------------------------------------------------

export async function sendFriendRequest(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const email = normalizeEmail(String(formData.get("email") ?? ""));

  if (!isEmail(email)) return { error: "Enter a valid email address." };
  if (email === normalizeEmail(user.email)) return { error: "You can't friend yourself." };

  const { data } = await db().from("users").select("id").eq("email", email).maybeSingle();
  const friend = data as { id: string } | null;
  if (!friend) return { error: "Nobody is signed up with that email." };

  const { error } = await db()
    .from("friendships")
    .insert({ requester_id: user.id, addressee_id: friend.id });

  if (error) {
    return {
      error:
        error.code === "23505"
          ? "You already have a request or friendship with them."
          : error.message,
    };
  }

  revalidatePath("/friends");
  return { ok: true };
}

export async function acceptFriendRequest(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");

  // Only the addressee can accept, and only while it is still pending.
  await db()
    .from("friendships")
    .update({ status: "accepted" })
    .eq("id", id)
    .eq("addressee_id", user.id)
    .eq("status", "pending");

  revalidatePath("/friends");
}

/** Declines a pending request, cancels one you sent, or unfriends someone. */
export async function removeFriendship(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");

  await db()
    .from("friendships")
    .delete()
    .eq("id", id)
    .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);

  revalidatePath("/friends");
}

// Milestones ------------------------------------------------------------

export async function createMilestone(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const recipientId = String(formData.get("recipient_id") ?? "");
  const target = Number(String(formData.get("target_amount") ?? "").trim());
  const reward = String(formData.get("reward") ?? "").trim();

  if (!recipientId) return { error: "Pick a friend." };
  if (!Number.isFinite(target) || target <= 0) return { error: "Enter a target above $0." };
  if (!reward) return { error: "Say what you're offering." };
  if (!(await areFriends(user.id, recipientId))) {
    return { error: "You can only set milestones for your friends." };
  }

  const { error } = await db().from("milestones").insert({
    proposer_id: user.id,
    recipient_id: recipientId,
    target_amount: target.toFixed(2),
    reward,
  });

  if (error) return { error: error.message };

  revalidatePath("/milestones/proposed");
  redirect("/milestones/proposed");
}
