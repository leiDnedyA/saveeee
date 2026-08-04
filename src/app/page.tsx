import Link from "next/link";

export default function LandingPage() {
  return (
    <div className="landing">
      <h1>Saveeee</h1>
      <p>
        <Link href="/signin">Sign in</Link> &nbsp;·&nbsp; <Link href="/signup">Sign up</Link>
      </p>
    </div>
  );
}
