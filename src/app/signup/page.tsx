import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthForm } from "@/components/AuthForm";
import { signUp } from "@/lib/actions";
import { currentUser } from "@/lib/auth";

export default async function SignUpPage() {
  if (await currentUser()) redirect("/funds");

  return (
    <main>
      <h1>Sign up</h1>
      <p className="subtitle">
        Already have an account? <Link href="/signin">Sign in</Link>
      </p>
      <AuthForm action={signUp} submitLabel="Create account" minPasswordLength={8} />
    </main>
  );
}
