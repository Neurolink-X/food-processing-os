import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SubmitButton } from "../../../../components/submit-button";
import { identityCopy } from "../../../../locales/identity";
import { isLocale } from "../../../../locales/messages";
import { submitIdentity } from "../../../../server/modules/identity/actions";
import { identityClient } from "../../../../server/modules/identity/client";
import {safeQuoteReturn} from "../../../../lib/quote-return";
import { authConfig } from "../../../../server/modules/identity/config";

export default async function AuthPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; flow: string }>;
  searchParams: Promise<{ status?: string; next?: string }>;
}) {
  const { locale, flow } = await params;
  if (!isLocale(locale) || (flow !== "login" && flow !== "signup" && flow !== "forgot" && flow !== "reset")) notFound();
  const copy = identityCopy[locale];
  const root = `/${locale}`;
  const config = authConfig();
  const { status,next } = await searchParams;
  const returnTo=flow==="login"?safeQuoteReturn(locale,next):"";

  if (config && flow === "reset") {
    const client = await identityClient();
    const user = (await client?.auth.getUser())?.data.user;
    if (!user?.email_confirmed_at) redirect(`${root}/auth/forgot`);
  }

  const notices: Record<string, string> = {
    email: copy.mail, invalid: copy.invalid, failed: copy.failed, unavailable: copy.unavailable,
    "callback-error": copy.callback, unverified: copy.unverified,
  };
  const notice = !config ? copy.unavailable : status && Object.hasOwn(notices, status) ? notices[status] : undefined;

  return (
    <main className="site-shell auth-experience"><aside className="auth-intro"><p className="journey-kicker">FoodZeno</p><h2>{locale==="hi"?"आपके खाद्य व्यवसाय का कार्यक्षेत्र":"One workspace for your food business."}</h2><p>{locale==="hi"?"सोर्सिंग, निर्माण और व्यवसाय संचालन प्रबंधित करें।":"Manage sourcing, manufacturing and business operations."}</p><Link href={root} className="editorial-secondary">{locale==="hi"?"होम पर वापस":"Back to home"} →</Link></aside><section className="auth-panel">
      <h1 className="text-3xl font-semibold">{copy[flow]}</h1>
      {notice && <p className="mt-4" role="status">{notice}</p>}
      {config && (
        <form className="mt-6 grid gap-5" action={submitIdentity.bind(null, locale, flow)}>
          {returnTo&&<input type="hidden" name="next" value={returnTo}/>}
          {flow !== "reset" && (
            <label className="grid gap-2">
              {copy.email}
              <input className="account-input" name="email" type="email" autoComplete="email" maxLength={254} required />
            </label>
          )}
          {flow !== "forgot" && (
            <label className="grid gap-2">
              {copy.password}
              <input className="account-input" name="password" type="password" autoComplete={flow === "login" ? "current-password" : "new-password"} minLength={flow === "login" ? 1 : 12} maxLength={72} required />
            </label>
          )}
          <SubmitButton label={copy[flow]} waiting={copy.waiting} />
        </form>
      )}
      <nav className="auth-links">
        {flow !== "login" && <Link className="underline" href={`${root}/auth/login`}>{copy.login}</Link>}
        {flow !== "signup" && <Link className="underline" href={`${root}/auth/signup`}>{copy.signup}</Link>}
        {flow !== "forgot" && <Link className="underline" href={`${root}/auth/forgot`}>{copy.forgot}</Link>}
      </nav></section>
    </main>
  );
}
