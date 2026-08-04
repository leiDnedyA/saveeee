import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthForm } from "@/components/AuthForm";
import { signIn } from "@/lib/actions";
import { currentUser } from "@/lib/auth";

export default async function SignInPage() {
  if (await currentUser()) redirect("/funds");

  return (
    <main>
      <h1>Sign in</h1>
      <p className="subtitle">
        Need an account? <Link href="/signup">Sign up</Link>
      </p>
      <AuthForm action={signIn} submitLabel="Sign in" />
    </main>
  );
}
