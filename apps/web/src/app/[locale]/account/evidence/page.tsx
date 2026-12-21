import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SubmitButton } from "../../../../components/submit-button";
import { catalogCopy } from "../../../../locales/catalog";
import { isLocale } from "../../../../locales/messages";
import { changeCatalog } from "../../../../server/modules/catalog/actions";
import {identityClient,verifiedSession} from "../../../../server/modules/identity/client";

export const dynamic = "force-dynamic";

export default async function EvidenceReview({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const client = await identityClient();
  const session = client?await verifiedSession(client):undefined;
  if (!client || !session?.data.user?.email_confirmed_at) redirect(`/${locale}/auth/login`);
  if (!(await client.rpc("can_review_business_profiles")).data) notFound();

  const result = await client.from("supplier_evidence").select("id,organisation_id,profile_revision,issuer,reference,valid_through,status")
    .in("status", ["pending", "approved"]).order("status", { ascending: false }).order("created_at").order("id");
  const copy = catalogCopy[locale];
  const { status } = await searchParams;
  return (
    <main className="mx-auto grid max-w-3xl gap-5 px-6 py-12">
      <Link className="underline" href={`/${locale}/account`}>{copy.back}</Link>
      <h1 className="text-3xl font-semibold">{copy.reviews}</h1>
      <p>{copy.reviewerHelp}</p>
      {status === "saved" && <p role="status">{copy.saved}</p>}
      {status === "failed" && <p role="alert">{copy.failed}</p>}
      {result.error ? <p role="alert">{copy.error}</p> : result.data?.length ? (
        <ul className="grid gap-4">
          {result.data.map((item) => (
            <li key={item.id} className="break-words rounded-lg border border-[var(--border)] p-4">
              <h2 className="font-semibold">{item.issuer} · {item.reference}</h2>
              <p>{item.organisation_id} · #{item.profile_revision}</p>
              <p>{copy.expiry} · {item.valid_through} · {item.status === "pending" ? copy.pending : copy.approved}</p>
              <form className="mt-4 grid gap-3" action={changeCatalog.bind(null, locale, "", "review")}>
                <input type="hidden" name="id" value={item.id} />
                <label>{copy.decision}
                  <select className="account-input" name="decision" defaultValue="" required>
                    <option value="" disabled>—</option>
                    {item.status === "pending" ? (
                      <><option value="approved">{copy.approveAction}</option><option value="rejected">{copy.rejectAction}</option></>
                    ) : <option value="revoked">{copy.revokeAction}</option>}
                  </select>
                </label>
                <label>{copy.note}<textarea className="account-input py-2" name="note" minLength={3} maxLength={500} required /></label>
                <SubmitButton label={copy.decide} waiting={copy.waiting} />
              </form>
            </li>
          ))}
        </ul>
      ) : <p>{copy.none}</p>}
    </main>
  );
}
