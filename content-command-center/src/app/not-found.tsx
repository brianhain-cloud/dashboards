import Link from "next/link";

export default function NotFound() {
  return (
    <div className="login-wrap">
      <div className="login">
        <h1>Not found</h1>
        <p>
          <Link href="/">Back to the command center</Link>
        </p>
      </div>
    </div>
  );
}
