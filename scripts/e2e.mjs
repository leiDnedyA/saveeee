// End-to-end walkthrough of the real app in a headless browser.
// Run via ./scripts/local-stack.sh e2e — it needs the app and the local
// postgres + PostgREST stack running.
import { mkdirSync } from "node:fs";

import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://localhost:53001";
const SHOTS = process.env.SHOTS ?? "./e2e-screenshots";
mkdirSync(SHOTS, { recursive: true });

let failures = 0;
function check(name, cond, extra = "") {
  if (cond) console.log(`  ok  ${name}`);
  else {
    failures++;
    console.log(`FAIL  ${name} ${extra}`);
  }
}

const browser = await chromium.launch();

async function session(label) {
  const ctx = await browser.newContext({ viewport: { width: 900, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => {
    failures++;
    console.log(`FAIL  [${label}] page error: ${e.message}`);
  });
  return { ctx, page };
}

async function signUp(page, email, password) {
  await page.goto(`${BASE}/signup`);
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/funds`, { timeout: 15000 });
}

// Fresh addresses per run so repeated runs don't collide on the unique index.
const stamp = process.env.STAMP ?? Date.now().toString(36);
const aliceEmail = `alice${stamp}@example.com`;
const bobEmail = `bob${stamp}@example.com`;

console.log("\nlanding + auth gate");
{
  const { page } = await session("anon");
  await page.goto(BASE);
  check("landing says Saveeee", (await page.textContent("h1")) === "Saveeee");
  await page.screenshot({ path: `${SHOTS}/01-landing.png` });

  await page.goto(`${BASE}/funds`);
  check("signed-out /funds redirects to /signin", page.url() === `${BASE}/signin`, page.url());

  await page.goto(`${BASE}/milestones/for-me`);
  check("signed-out milestones redirects", page.url() === `${BASE}/signin`, page.url());
}

console.log("\nsign up + bad credentials");
const alice = await session("alice");
const bob = await session("bob");
{
  await alice.page.goto(`${BASE}/signup`);
  await alice.page.fill("#email", aliceEmail);
  await alice.page.fill("#password", "short");
  await alice.page.click('button[type="submit"]');
  await alice.page.waitForTimeout(500);
  check("short password blocked by the browser", alice.page.url() === `${BASE}/signup`);

  // Strip the minlength attribute so the server-side guard is what answers.
  await alice.page.evaluate(() => document.querySelector("#password").removeAttribute("minlength"));
  await alice.page.click('button[type="submit"]');
  await alice.page.waitForSelector(".error");
  check(
    "short password rejected server-side too",
    (await alice.page.textContent(".error"))?.includes("at least 8"),
  );
  check(
    "email survives a rejected submit",
    (await alice.page.inputValue("#email")) === aliceEmail,
    await alice.page.inputValue("#email"),
  );

  await alice.page.fill("#password", "correct-horse");
  await alice.page.click('button[type="submit"]');
  await alice.page.waitForURL(`${BASE}/funds`, { timeout: 15000 });
  check("signup lands on /funds", alice.page.url() === `${BASE}/funds`);

  await signUp(bob.page, bobEmail, "battery-staple");

  // Duplicate email.
  const { page: dupe } = await session("dupe");
  await dupe.goto(`${BASE}/signup`);
  await dupe.fill("#email", aliceEmail.toUpperCase());
  await dupe.fill("#password", "something-else");
  await dupe.click('button[type="submit"]');
  await dupe.waitForSelector(".error");
  check(
    "duplicate email (different case) is rejected",
    (await dupe.textContent(".error"))?.includes("already registered"),
  );

  await dupe.goto(`${BASE}/signin`);
  await dupe.fill("#email", aliceEmail);
  await dupe.fill("#password", "wrong-password");
  await dupe.click('button[type="submit"]');
  await dupe.waitForSelector(".error");
  check(
    "wrong password is rejected",
    (await dupe.textContent(".error"))?.includes("Incorrect email or password"),
  );
}

console.log("\nfunds");
{
  const p = bob.page;
  await p.goto(`${BASE}/funds`);
  check(
    'new fund label placeholder is "Navigant Savings"',
    (await p.getAttribute("#label", "placeholder")) === "Navigant Savings",
  );
  check("empty state shown", (await p.textContent(".empty"))?.includes("No funds yet"));

  await p.fill("#label", "Navigant Savings");
  await p.fill("#amount", "300.50");
  await p.click('button:has-text("Add fund")');
  await p.waitForSelector("ul.list li");
  check("fund label input clears after add", (await p.inputValue("#label")) === "");

  await p.fill("#label", "Cash stash");
  await p.fill("#amount", "120.25");
  await p.click('button:has-text("Add fund")');
  await p.waitForFunction(() => document.querySelectorAll("ul.list li").length === 2);
  check("total sums both funds", (await p.textContent(".total")) === "$420.75");
  await p.screenshot({ path: `${SHOTS}/02-funds.png` });

  // Remove one, then re-add so later milestone maths stay predictable.
  await p.click('ul.list li:nth-child(2) button:has-text("Remove")');
  await p.waitForFunction(() => document.querySelectorAll("ul.list li").length === 1);
  check("remove drops the fund and the total", (await p.textContent(".total")) === "$300.50");

  await p.fill("#label", "Cash stash");
  await p.fill("#amount", "120.25");
  await p.click('button:has-text("Add fund")');
  await p.waitForFunction(() => document.querySelectorAll("ul.list li").length === 2);
  check("re-added", (await p.textContent(".total")) === "$420.75");
}

console.log("\nfriends");
{
  await alice.page.goto(`${BASE}/friends`);
  await alice.page.fill("#friend-email", "nobody@example.com");
  await alice.page.click('button:has-text("Send request")');
  await alice.page.waitForSelector(".error");
  check(
    "unknown email is rejected",
    (await alice.page.textContent(".error"))?.includes("Nobody is signed up"),
  );
  check(
    "friend email survives a rejected submit",
    (await alice.page.inputValue("#friend-email")) === "nobody@example.com",
  );

  await alice.page.fill("#friend-email", aliceEmail);
  await alice.page.click('button:has-text("Send request")');
  await alice.page.waitForFunction(() =>
    document.querySelector(".error")?.textContent?.includes("friend yourself"),
  );
  check("self-friending is rejected", true);

  await alice.page.fill("#friend-email", bobEmail);
  await alice.page.click('button:has-text("Send request")');
  await alice.page.waitForSelector('h2:has-text("Waiting on them")');
  check("outgoing request listed", (await alice.page.textContent("body")).includes(bobEmail));

  await alice.page.fill("#friend-email", bobEmail);
  await alice.page.click('button:has-text("Send request")');
  await alice.page.waitForSelector(".error");
  check(
    "duplicate request is rejected",
    (await alice.page.textContent(".error"))?.includes("already have a request"),
  );

  await bob.page.goto(`${BASE}/friends`);
  check(
    "incoming request visible to bob",
    (await bob.page.textContent("body")).includes("Requests for you"),
  );
  await bob.page.screenshot({ path: `${SHOTS}/03-friend-request.png` });

  await bob.page.click('button:has-text("Accept")');
  await bob.page.waitForSelector('h2:has-text("1 friend")');
  check("bob now has 1 friend", true);

  await alice.page.goto(`${BASE}/friends`);
  check(
    "alice also sees the friendship",
    (await alice.page.textContent('h2:has-text("friend")')).includes("1 friend"),
  );
  await alice.page.screenshot({ path: `${SHOTS}/04-friends.png` });
}

console.log("\nmilestones");
{
  await alice.page.click('a:has-text("Propose a milestone")');
  await alice.page.waitForURL(/\/milestones\/new/);
  check(
    "friend is preselected from the deep link",
    (await alice.page.textContent("#recipient_id option:checked")) === bobEmail,
  );

  await alice.page.fill("#target_amount", "500");
  await alice.page.fill("#reward", "buy you an ice cream");
  await alice.page.screenshot({ path: `${SHOTS}/05-new-milestone.png` });
  await alice.page.click('button:has-text("Propose milestone")');
  await alice.page.waitForURL(`${BASE}/milestones/proposed`, { timeout: 15000 });

  await alice.page.goto(`${BASE}/milestones/new`);
  await alice.page.selectOption("#recipient_id", { label: bobEmail });
  await alice.page.fill("#target_amount", "400");
  await alice.page.fill("#reward", "buy you a coffee");
  await alice.page.click('button:has-text("Propose milestone")');
  await alice.page.waitForURL(`${BASE}/milestones/proposed`, { timeout: 15000 });

  const proposed = await alice.page.textContent("body");
  check("proposer sees both milestones", proposed.includes("ice cream") && proposed.includes("coffee"));
  check("proposer sees 1 of 2 reached", proposed.includes("1 of 2 reached"), proposed.slice(0, 200));
  check("no edit/delete controls on proposed milestones", (await alice.page.locator("ul.list button").count()) === 0);
  check("progress uses bob's savings", proposed.includes("$420.75"));
  await alice.page.screenshot({ path: `${SHOTS}/06-proposed.png` });

  await bob.page.goto(`${BASE}/milestones/for-me`);
  const forMe = await bob.page.textContent("body");
  check("recipient sees the offers", forMe.includes("ice cream") && forMe.includes("coffee"));
  check("recipient sees the proposer's email", forMe.includes(aliceEmail));
  check("recipient sees 1 of 2 reached", forMe.includes("1 of 2 reached"));
  check("shortfall shown for the unreached one", forMe.includes("you need $79.25 more"));
  await bob.page.screenshot({ path: `${SHOTS}/07-for-me.png` });

  check(
    "alice's own 'for me' page is empty",
    (await (await alice.page.goto(`${BASE}/milestones/for-me`), alice.page.textContent(".empty")))
      .length > 0,
  );

  // Bob saves more and crosses the second target.
  await bob.page.goto(`${BASE}/funds`);
  await bob.page.fill("#label", "Bonus");
  await bob.page.fill("#amount", "100");
  await bob.page.click('button:has-text("Add fund")');
  await bob.page.waitForFunction(() => document.querySelectorAll("ul.list li").length === 3);

  await bob.page.goto(`${BASE}/milestones/for-me`);
  const after = await bob.page.textContent("body");
  check("both milestones now reached", after.includes("2 of 2 reached"), after.slice(0, 300));
  check("badge count", (await bob.page.locator(".badge.reached").count()) === 2);
  await bob.page.screenshot({ path: `${SHOTS}/08-for-me-reached.png` });

  await alice.page.goto(`${BASE}/milestones/proposed`);
  check(
    "proposer sees the updated progress too",
    (await alice.page.textContent("body")).includes("2 of 2 reached"),
  );
}

console.log("\nsign out");
{
  await bob.page.click('button:has-text("Sign out")');
  await bob.page.waitForURL(`${BASE}/`, { timeout: 15000 });
  await bob.page.goto(`${BASE}/funds`);
  check("after sign out /funds redirects", bob.page.url() === `${BASE}/signin`, bob.page.url());
}

await browser.close();
console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
