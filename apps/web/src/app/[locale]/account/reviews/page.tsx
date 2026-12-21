import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SubmitButton } from "../../../../components/submit-button";
import { businessCopy } from "../../../../locales/business";
import { isLocale } from "../../../../locales/messages";
import { changeBusiness } from "../../../../server/modules/identity/business-actions";
import {identityClient,verifiedSession} from "../../../../server/modules/identity/client";

export const dynamic = "force-dynamic";

export default async function ReviewsPage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const client = await identityClient();
  const { data } = (client?await verifiedSession(client):undefined) ?? {};
  if (!client || !data?.user?.email_confirmed_at) redirect(`/${locale}/auth/login`);
  if (!(await client.rpc("can_review_business_profiles")).data) notFound();

  const { data: requests, error } = await client.from("organisation_business_reviews")
    .select("id,profile_snapshot").eq("status", "pending").order("requested_at").order("id").limit(25);
  const copy = businessCopy[locale];
  const { status } = await searchParams;
  const notice = status && Object.hasOwn(copy.notices, status) ? copy.notices[status as keyof typeof copy.notices] : undefined;

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <Link className="underline" href={`/${locale}/account`}>{copy.account}</Link>
      <h1 className="mt-5 text-3xl font-semibold">{copy.review}</h1>
      <p className="mt-3">{copy.internal}</p>
      {notice && <p className="mt-4" role="status">{notice}</p>}
      {error ? <p className="mt-5" role="alert">{copy.reviewError}</p> : requests?.length ? (
        <ul className="mt-6 grid gap-4">
          {requests.map(({ id, profile_snapshot: profile }) => (
            <li key={id} className="rounded-lg border border-[var(--border)] p-4">
              <h2 className="font-semibold">{profile.legal_name}</h2>
              <p className="mt-1">{copy.types[profile.business_type as keyof typeof copy.types]} · {profile.city}, {profile.region}</p>
              <form className="mt-4 grid gap-3" action={changeBusiness.bind(null, locale, id, "review")}>
                <label className="grid gap-2">{copy.outcome}
                  <select className="account-input" name="decision" defaultValue="" required>
                    <option value="" disabled>—</option>
                    <option value="changes_requested">{copy.states.changes_requested}</option>
                    <option value="approved">{copy.states.approved}</option>
                  </select>
                </label>
                <label className="grid gap-2">{copy.note}
                  <textarea className="account-input py-2" name="note" minLength={3} maxLength={500} required />
                </label>
                <SubmitButton label={copy.decide} waiting={copy.waiting} />
              </form>
            </li>
          ))}
        </ul>
      ) : <p className="mt-5">{copy.empty}</p>}
    </main>
  );
}
