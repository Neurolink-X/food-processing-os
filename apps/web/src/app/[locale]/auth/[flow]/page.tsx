import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SubmitButton } from "../../../../components/submit-button";
import { identityCopy } from "../../../../locales/identity";
import { isLocale } from "../../../../locales/messages";
import { submitIdentity, startGoogleIdentity } from "../../../../server/modules/identity/actions";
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
  const returnTo=flow==="login"||flow==="signup"?safeQuoteReturn(locale,next):"";
  const continuation=returnTo?"?"+new URLSearchParams({next:returnTo}):"";

  if (config && flow === "reset") {
    const client = await identityClient();
    const user = (await client?.auth.getUser())?.data.user;
    if (!user?.email_confirmed_at) redirect(`${root}/auth/forgot`);
  }

  const notices: Record<string, string> = {
    email: copy.mail, invalid: copy.invalid, failed: copy.failed, unavailable: copy.unavailable,
    "callback-error": copy.callback, unverified: copy.unverified,
    "google-error": locale==="hi"?"Google साइन इन पूरा नहीं हुआ। ईमेल से साइन इन करें या फिर प्रयास करें।":"Google sign-in could not be completed. Try again or sign in with email.",
  };
  const notice = !config ? copy.unavailable : status && Object.hasOwn(notices, status) ? notices[status] : undefined;

  return (
    <main className="site-shell auth-experience"><aside className="auth-intro"><p className="journey-kicker">FoodZeno</p><h2>{locale==="hi"?"खाद्य खरीद और व्यापार का एक मंच":"One account. Shop or grow your food business."}</h2><p>{locale==="hi"?"खरीदें, सप्लायर खोजें या अपना व्यवसाय प्रबंधित करें।":"Shop, find suppliers or manage your business in one place."}</p><Link href={root} className="editorial-secondary">{locale==="hi"?"होम पर वापस":"Back to home"} →</Link></aside><section className="auth-panel">
      <h1 className="text-3xl font-semibold">{copy[flow]}</h1>
      {notice && <p className="mt-4" role="status">{notice}</p>}
      {config && (flow === "login" || flow === "signup") && <div className="mt-6 grid gap-3"><form action={startGoogleIdentity.bind(null,locale)}>{returnTo&&<input type="hidden" name="next" value={returnTo}/>}<button type="submit" className="w-full rounded-xl border border-current px-4 py-3 flex items-center justify-center gap-3 font-semibold"><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.9 6.1-15z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1a12.3 12.3 0 0 1-18.3-6.4H5.8v5.3A20 20 0 0 0 24 44z"/><path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8z"/><path fill="#EA4335" d="M24 11.9c3 0 5.7 1 7.8 3l5.9-5.8A20 20 0 0 0 5.8 15.1l6.8 5.3A12 12 0 0 1 24 11.9z"/></svg>{locale==="hi"?"Google के साथ जारी रखें":"Continue with Google"}</button></form><div className="fz-auth-divider"><span>{locale==="hi"?"या ईमेल से जारी रखें":"or continue with email"}</span></div></div>}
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
        {flow !== "login" && <Link className="underline" href={`${root}/auth/login${continuation}`}>{copy.login}</Link>}
        {flow !== "signup" && <Link className="underline" href={`${root}/auth/signup${continuation}`}>{copy.signup}</Link>}
        {flow !== "forgot" && <Link className="underline" href={`${root}/auth/forgot`}>{copy.forgot}</Link>}
      </nav></section>
    </main>
  );
}
