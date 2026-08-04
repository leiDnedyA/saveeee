import Link from "next/link";

import { SubmitButton } from "@/components/SubmitButton";
import { signOut } from "@/lib/actions";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <>
      <nav className="nav">
        <Link href="/funds" className="brand">
          Saveeee
        </Link>
        <Link href="/funds">Funds</Link>
        <Link href="/friends">Friends</Link>
        <Link href="/milestones/for-me">For me</Link>
        <Link href="/milestones/proposed">For friends</Link>
        <span className="spacer" />
        <span className="meta">{user.email}</span>
        <form action={signOut}>
          <SubmitButton className="secondary" pendingLabel="…">
            Sign out
          </SubmitButton>
        </form>
      </nav>
      <main>{children}</main>
    </>
  );
}
