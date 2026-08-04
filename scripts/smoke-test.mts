// Exercises the real data layer + the raw queries the server actions issue,
// against a throwaway postgres + PostgREST that mirrors the Supabase setup.
import assert from "node:assert/strict";

import { db } from "@/lib/supabase";
import {
  areFriends,
  listFriendsView,
  listFunds,
  milestonesForFriends,
  milestonesForMe,
  savingsTotal,
} from "@/lib/data";

let failures = 0;
async function test(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ok  ${name}`);
  } catch (err) {
    failures++;
    console.log(`FAIL  ${name}\n      ${(err as Error).message}`);
  }
}

async function mkUser(email: string): Promise<string> {
  const { data, error } = await db()
    .from("users")
    .insert({ email, password_hash: "x" })
    .select("id")
    .single();
  if (error) throw new Error(`mkUser(${email}): ${error.message}`);
  return data.id;
}

// Reset -----------------------------------------------------------------
for (const t of ["milestones", "friendships", "funds", "users"] as const) {
  const { error } = await db().from(t).delete().neq("id", "00000000-0000-0000-0000-000000000000");
  if (error) throw new Error(`reset ${t}: ${error.message}`);
}

const alice = await mkUser("alice@example.com");
const bob = await mkUser("bob@example.com");
const carol = await mkUser("carol@example.com");

console.log("\nusers");

await test("duplicate email is rejected with code 23505", async () => {
  const { error } = await db()
    .from("users")
    .insert({ email: "alice@example.com", password_hash: "x" });
  assert.equal(error?.code, "23505");
});

await test("case-different email collides via lower(email) index", async () => {
  const { error } = await db()
    .from("users")
    .insert({ email: "ALICE@example.com", password_hash: "x" });
  assert.equal(error?.code, "23505");
});

console.log("\nfunds");

await test("listFunds + savingsTotal sum a user's funds", async () => {
  const { error } = await db()
    .from("funds")
    .insert([
      { user_id: bob, label: "Navigant Savings", amount: "300.50" },
      { user_id: bob, label: "Cash under mattress", amount: "120.25" },
      { user_id: alice, label: "Checking", amount: "10.00" },
    ]);
  assert.equal(error, null);

  const funds = await listFunds(bob);
  assert.equal(funds.length, 2);
  assert.equal(typeof funds[0].amount, "number");
  assert.equal(funds[0].label, "Navigant Savings");
  assert.equal(await savingsTotal(bob), 420.75);
  assert.equal(await savingsTotal(alice), 10);
  assert.equal(await savingsTotal(carol), 0);
});

await test("removeFund scoping stops deleting someone else's fund", async () => {
  const { data } = await db().from("funds").select("id").eq("user_id", alice).single();
  // Alice's fund, attacker is bob — mirrors removeFund()'s .eq("user_id", user.id)
  await db().from("funds").delete().eq("id", data!.id).eq("user_id", bob);
  assert.equal(await savingsTotal(alice), 10, "alice's fund should survive");

  await db().from("funds").delete().eq("id", data!.id).eq("user_id", alice);
  assert.equal(await savingsTotal(alice), 0, "owner's own delete should work");
});

await test("negative amounts are rejected by the check constraint", async () => {
  const { error } = await db()
    .from("funds")
    .insert({ user_id: bob, label: "Debt", amount: "-5.00" });
  assert.equal(error?.code, "23514");
});

console.log("\nfriendships");

await test("self-friending is rejected", async () => {
  const { error } = await db()
    .from("friendships")
    .insert({ requester_id: alice, addressee_id: alice });
  assert.equal(error?.code, "23514");
});

await test("pending request shows as outgoing for sender, incoming for receiver", async () => {
  const { error } = await db()
    .from("friendships")
    .insert({ requester_id: alice, addressee_id: bob });
  assert.equal(error, null);

  const aliceView = await listFriendsView(alice);
  assert.deepEqual(aliceView.friends, []);
  assert.equal(aliceView.outgoing.length, 1);
  assert.equal(aliceView.outgoing[0].user.email, "bob@example.com");
  assert.equal(aliceView.incoming.length, 0);

  const bobView = await listFriendsView(bob);
  assert.equal(bobView.incoming.length, 1);
  assert.equal(bobView.incoming[0].user.email, "alice@example.com");
  assert.equal(bobView.outgoing.length, 0);
});

await test("reverse-direction duplicate request is rejected", async () => {
  const { error } = await db()
    .from("friendships")
    .insert({ requester_id: bob, addressee_id: alice });
  assert.equal(error?.code, "23505");
});

await test("areFriends is false while pending", async () => {
  assert.equal(await areFriends(alice, bob), false);
  assert.equal(await areFriends(bob, alice), false);
});

await test("only the addressee can accept", async () => {
  const { data } = await db().from("friendships").select("id").single();
  const id = data!.id;

  // Alice is the requester; her accept must be a no-op.
  await db()
    .from("friendships")
    .update({ status: "accepted" })
    .eq("id", id)
    .eq("addressee_id", alice)
    .eq("status", "pending");
  assert.equal(await areFriends(alice, bob), false, "requester must not self-accept");

  await db()
    .from("friendships")
    .update({ status: "accepted" })
    .eq("id", id)
    .eq("addressee_id", bob)
    .eq("status", "pending");
  assert.equal(await areFriends(alice, bob), true);
  assert.equal(await areFriends(bob, alice), true, "areFriends is direction-agnostic");
});

await test("accepted pair appears in both friends lists", async () => {
  assert.deepEqual((await listFriendsView(alice)).friends.map((u) => u.email), [
    "bob@example.com",
  ]);
  assert.deepEqual((await listFriendsView(bob)).friends.map((u) => u.email), [
    "alice@example.com",
  ]);
  assert.deepEqual((await listFriendsView(carol)).friends, []);
});

await test("removeFriendship only touches your own rows", async () => {
  const { data } = await db().from("friendships").select("id").single();
  const id = data!.id;

  // Carol is unrelated to this friendship.
  await db()
    .from("friendships")
    .delete()
    .eq("id", id)
    .or(`requester_id.eq.${carol},addressee_id.eq.${carol}`);
  assert.equal(await areFriends(alice, bob), true, "stranger must not unfriend");
});

console.log("\nmilestones");

await test("self-milestones are rejected", async () => {
  const { error } = await db()
    .from("milestones")
    .insert({ proposer_id: alice, recipient_id: alice, target_amount: "10", reward: "nope" });
  assert.equal(error?.code, "23514");
});

await test("zero/negative targets are rejected", async () => {
  const { error } = await db()
    .from("milestones")
    .insert({ proposer_id: alice, recipient_id: bob, target_amount: "0", reward: "nope" });
  assert.equal(error?.code, "23514");
});

await test("milestone progress tracks the recipient's savings", async () => {
  const { error } = await db()
    .from("milestones")
    .insert([
      { proposer_id: alice, recipient_id: bob, target_amount: "500.00", reward: "an ice cream" },
      { proposer_id: alice, recipient_id: bob, target_amount: "400.00", reward: "a coffee" },
    ]);
  assert.equal(error, null);

  // Bob has 420.75 saved.
  const forBob = await milestonesForMe(bob);
  assert.equal(forBob.length, 2);
  for (const m of forBob) {
    assert.equal(m.counterpart.email, "alice@example.com", "counterpart is the proposer");
    assert.equal(m.saved, 420.75);
    assert.equal(typeof m.target_amount, "number");
    assert.equal(m.reached, m.target_amount <= 420.75);
  }
  assert.equal(forBob.filter((m) => m.reached).length, 1);
});

await test("proposer's view shows the recipient and their progress", async () => {
  const mine = await milestonesForFriends(alice);
  assert.equal(mine.length, 2);
  for (const m of mine) {
    assert.equal(m.counterpart.email, "bob@example.com", "counterpart is the recipient");
    assert.equal(m.saved, 420.75, "progress is the recipient's savings, not the proposer's");
  }
});

await test("milestones don't leak to unrelated users", async () => {
  assert.deepEqual(await milestonesForMe(alice), []);
  assert.deepEqual(await milestonesForFriends(bob), []);
  assert.deepEqual(await milestonesForMe(carol), []);
  assert.deepEqual(await milestonesForFriends(carol), []);
});

await test("reaching the target flips the badge", async () => {
  const before = await milestonesForMe(bob);
  assert.equal(before.filter((m) => m.reached).length, 1);

  await db().from("funds").insert({ user_id: bob, label: "Bonus", amount: "100.00" });

  const after = await milestonesForMe(bob);
  assert.equal(after.filter((m) => m.reached).length, 2);
  assert.equal(after[0].saved, 520.75);
});

console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
