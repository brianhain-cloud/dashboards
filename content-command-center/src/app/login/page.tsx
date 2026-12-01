import { Bolt } from "@/components/bits";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  const missing = !process.env.APP_PASSWORD;
  return (
    <div className="login-wrap">
      <form className="login" action="/api/auth/login" method="post">
        <span className="bolt">
          <Bolt />
        </span>
        <h1>Content Command Center</h1>
        <p>I help wellness founders and operators run their bodies and businesses like athletes.</p>
        {missing ? <p className="form-error">Set APP_PASSWORD before signing in.</p> : null}
        {params.error ? <p className="form-error">That password didn&apos;t match.</p> : null}
        <label className="field">
          <span>Password</span>
          <input name="password" type="password" autoFocus required disabled={missing} />
        </label>
        <button className="btn primary" type="submit" style={{ marginTop: 14 }} disabled={missing}>
          Enter
        </button>
      </form>
    </div>
  );
}
