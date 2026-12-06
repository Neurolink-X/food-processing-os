import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SubmitButton } from "../../../../../components/submit-button";
import { businessCopy, businessTypes } from "../../../../../locales/business";
import { isLocale } from "../../../../../locales/messages";
import { changeBusiness } from "../../../../../server/modules/identity/business-actions";
import {identityClient,verifiedSession} from "../../../../../server/modules/identity/client";

export default async function BusinessPage({ params, searchParams }: {
  params: Promise<{ locale: string; organisationId: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { locale, organisationId } = await params;
  if (!isLocale(locale) || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(organisationId)) notFound();
  const client = await identityClient();
  const { data } = (client?await verifiedSession(client):undefined) ?? {};
  if (!client || !data?.user?.email_confirmed_at) redirect(`/${locale}/auth/login`);

  const { data: membership } = await client.from("organisation_memberships")
    .select("role").eq("organisation_id", organisationId).eq("user_id", data.user.id).maybeSingle();
  if (!membership) notFound();
  const owner = membership.role === "owner";
  const editor = owner || membership.role === "manager";

  const [profileResult, reviewResult, rosterResult] = await Promise.all([
    client.from("organisation_business_profiles").select("legal_name,business_type,city,region,revision")
      .eq("organisation_id", organisationId).maybeSingle(),
    client.from("organisation_business_reviews").select("revision,status,decision_note")
      .eq("organisation_id", organisationId).order("revision", { ascending: false }).limit(1).maybeSingle(),
    owner ? client.rpc("organisation_roster", { target_org: organisationId }) : null,
  ]);
  const profile = profileResult.data;
  const review = reviewResult.data?.revision === profile?.revision ? reviewResult.data : null;
  const reviewStatus: unknown = review?.status;
  const state = reviewStatus === "pending" || reviewStatus === "approved" || reviewStatus === "changes_requested"
    ? reviewStatus : "draft";
  const ready = !profileResult.error && !reviewResult.error;
  const copy = businessCopy[locale];
  const { status } = await searchParams;
  const notice = status && Object.hasOwn(copy.notices, status) ? copy.notices[status as keyof typeof copy.notices] : undefined;

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <Link className="underline" href={`/${locale}/account`}>{copy.account}</Link>
      <header className="workspace-heading mt-3"><h1 className="text-3xl font-semibold">{locale==="hi"?"व्यवसाय पंजीकरण और टीम":"Business registration & team"}</h1><p>{locale==="hi"?"व्यवसाय प्रकार चुनें, जानकारी सहेजें और समीक्षा के लिए भेजें।":"Choose your business type, save your details and submit for verification."}</p></header>{status==="created"&&<p role="status" className="mt-4">{locale==="hi"?"खाता बनाया गया। अब व्यवसाय जानकारी भरें।":"Workspace created. Complete your business details below."}</p>}<ol className="fz-onboarding-steps" aria-label={locale==="hi"?"पंजीकरण चरण":"Registration steps"}><li>{locale==="hi"?"1. व्यवसाय जानकारी":"1. Business details"}</li><li>{locale==="hi"?"2. सत्यापन":"2. Verification"}</li><li>{locale==="hi"?"3. डैशबोर्ड":"3. Dashboard"}</li></ol>
      {notice && <p className="mt-4" role="status">{notice}</p>}
      {ready ? (
        <>
          <p className="mt-4">{copy.reviewStatus} · <strong>{copy.states[state]}</strong></p>{profile&&<Link className="language-link mt-3" href={`/${locale}/account/dashboard/${organisationId}`}>{locale==="hi"?"डैशबोर्ड खोलें":"Open business dashboard"}</Link>}{state==="draft"&&<p className="text-sm">{locale==="hi"?"प्रोफ़ाइल सहेजने के बाद मालिक समीक्षा के लिए भेज सकता है।":"Saving details does not approve commercial access. The owner must submit the profile for review."}</p>}
          {review?.decision_note && <p className="mt-2">{review.decision_note}</p>}
          {state === "pending" && <p className="mt-2">{copy.pendingEdit}</p>}
          {state === "approved" && <p className="mt-2">{copy.internal}</p>}
          {editor && state !== "pending" ? (
            <form className="mt-6 grid gap-4" action={changeBusiness.bind(null, locale, organisationId, "save")}>
              <input type="hidden" name="revision" value={profile?.revision ?? 0} />
              <label className="grid gap-2">{copy.legalName}
                <input className="account-input" name="name" defaultValue={profile?.legal_name} minLength={2} maxLength={120} required />
              </label>
              <label className="grid gap-2">{copy.type}
                <select className="account-input" name="type" defaultValue={profile?.business_type ?? ""} required>
                  <option value="" disabled>—</option>
                  {businessTypes.map((type) => <option key={type} value={type}>{copy.types[type]}</option>)}
                </select>
              </label>
              <label className="grid gap-2">{copy.city}
                <input className="account-input" name="city" defaultValue={profile?.city} minLength={2} maxLength={80} required />
              </label>
              <label className="grid gap-2">{copy.region}
                <input className="account-input" name="region" defaultValue={profile?.region} minLength={2} maxLength={80} required />
              </label>
              <SubmitButton label={copy.save} waiting={copy.waiting} />
            </form>
          ) : profile && (
            <dl className="mt-6 grid gap-2">
              <dt>{copy.legalName}</dt><dd className="font-medium">{profile.legal_name}</dd>
              <dt>{copy.type}</dt><dd className="font-medium">{copy.types[profile.business_type as keyof typeof copy.types]}</dd>
              <dt>{copy.city}</dt><dd className="font-medium">{profile.city}</dd>
              <dt>{copy.region}</dt><dd className="font-medium">{profile.region}</dd>
            </dl>
          )}
          {owner && profile && state === "draft" && (
            <form className="mt-6" action={changeBusiness.bind(null, locale, organisationId, "submit")}>
              <input type="hidden" name="revision" value={profile.revision} />
              <SubmitButton label={copy.submit} waiting={copy.waiting} />
            </form>
          )}
        </>
      ) : <p className="mt-4" role="alert">{copy.profileError}</p>}
      {owner && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">{copy.roster}</h2><p>{locale==="hi"?"मालिक सदस्य या प्रोफ़ाइल प्रबंधक अधिकार बदल सकता है।":"Only the organisation owner can assign member or profile manager access."}</p><Link className="language-link mt-2" href={`/${locale}/account#business-setup`}>{locale==="hi"?"सदस्य आमंत्रित करें":"Manage team invitations"}</Link>
          {rosterResult?.error ? <p className="mt-4" role="alert">{copy.rosterError}</p> : (
            <ul className="mt-4 grid gap-4">
              {rosterResult?.data?.map(({ member_id, email, member_role }: {
                member_id: string; email: string | null; member_role: "owner" | "manager" | "member";
              }) => (
                <li key={member_id} className="rounded-lg border border-[var(--border)] p-4">
                  <p className="break-all">{email} · {copy.roles[member_role]}</p>
                  {member_role !== "owner" && (
                    <form className="mt-3 flex flex-wrap items-end gap-3" action={changeBusiness.bind(null, locale, organisationId, "role")}>
                      <input type="hidden" name="member" value={member_id} />
                      <label className="grid gap-2">{copy.role}
                        <select className="account-input" name="role" defaultValue={member_role}>
                          <option value="member">{copy.roles.member}</option>
                          <option value="manager">{copy.roles.manager}</option>
                        </select>
                      </label>
                      <SubmitButton label={copy.update} waiting={copy.waiting} />
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}
