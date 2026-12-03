import {billingCopy} from "../../../locales/billing";
import {analyticsCopy} from "../../../locales/analytics";
import {researchCopy} from "../../../locales/research";
import {settlementCopy} from "../../../locales/export-settlement";
import {auditCopy} from "../../../locales/audit";
import {servicesCopy} from "../../../locales/industry-services";
import {modeCopy} from "../../../locales/business-modes";
import {manufacturingCopy} from "../../../locales/manufacturing";
import { masterCopy } from "../../../locales/master-catalog";
import { warehouseCopy } from "../../../locales/warehouses";
import { harvestCopy } from "../../../locales/harvest";
import { procurementCopy } from "../../../locales/procurement";
import { catalogCopy } from "../../../locales/catalog";
import Link from "next/link";
import { businessCopy } from "../../../locales/business";
import { notFound, redirect } from "next/navigation";
import { SubmitButton } from "../../../components/submit-button";
import { identityCopy } from "../../../locales/identity";
import { teamCopy } from "../../../locales/team";
import { isLocale } from "../../../locales/messages";
import { createOrganisation, endSession } from "../../../server/modules/identity/actions";
import { identityClient } from "../../../server/modules/identity/client";

import { acceptInvitation, inviteMember, revokeInvitation } from "../../../server/modules/identity/team-actions";

export const dynamic = "force-dynamic";

export default async function AccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const root = `/${locale}`;
  const client = await identityClient();
  if (!client) redirect(`${root}/auth/login?status=unavailable`);
  const { data } = await client.auth.getUser();
  if (!data.user) redirect(`${root}/auth/login`);
  if (!data.user.email_confirmed_at) redirect(`${root}/auth/login?status=unverified`);

  const [membershipResult, invitationResult, reviewAccess, modeAccess, exportReviewAccess, controlAccess] = await Promise.all([
    client.from("organisation_memberships")
      .select("organisation_id, role, organisations(name)")
      .eq("user_id", data.user.id)
      .order("created_at"),
    client.from("organisation_invitations")
      .select("id, organisation_id, organisation_name, invitee_email")
      .is("accepted_at", null)
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at"),
    client.rpc("can_review_business_profiles"),
    client.rpc("can_manage_business_mode"),
    client.rpc("can_review_export_documents"),
    client.rpc("platform_access"),
  ]);

  const { data: memberships, error } = membershipResult;
  const invitations = invitationResult.data ?? [];
  const email = data.user.email?.trim().toLowerCase();
  const inbox = invitations.filter((invitation) => invitation.invitee_email === email);
  const copy = identityCopy[locale];
  const team = teamCopy[locale];
  const { status } = await searchParams;
  const notices: Record<string, string> = { ...copy.messages, ...team.messages };
  const statusText = status && Object.hasOwn(notices, status) ? notices[status] : undefined;

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <header className="workspace-heading"><p className="text-sm font-semibold text-[var(--accent)]">{locale==="hi"?"आपका कार्यक्षेत्र":"Your workspace"}</p><h1 className="text-3xl font-semibold">{copy.account}</h1><p className="mt-2 break-all text-[var(--muted)]">{data.user.email}</p></header>
      <section className="mt-5"><h2 className="text-xl font-semibold">{locale==="hi"?"व्यवसाय संचालन":"Business operations"}</h2><nav className="workspace-shortcuts" aria-label={locale==="hi"?"व्यवसाय संचालन":"Business operations"}>
      <Link className="workspace-link" href={`${root}/shop`}>{locale==="hi"?"खाद्य दुकान":"Food shop"}</Link>
      <Link className="workspace-link" href={`${root}/account/notifications`}>{locale==="hi"?"सूचना केंद्र":"Notification centre"}</Link>
      {exportReviewAccess.data&&<Link className="workspace-link" href={`${root}/account/export-review`}>{settlementCopy[locale].reviewTitle}</Link>}
      {!controlAccess.error&&controlAccess.data&&Object.values(controlAccess.data).some(v=>v===true)&&<Link className="workspace-link" href={`${root}/account/control`}>{locale==="hi"?"प्रशासन केंद्र":"Administration centre"}</Link>}
      {modeAccess.data&&<Link className="workspace-link" href={`${root}/account/platform`}>{modeCopy[locale].title}</Link>}
      {reviewAccess.data && <Link className="workspace-link" href={`${root}/account/reviews`}>{businessCopy[locale].review}</Link>}
      {reviewAccess.data && <Link className="workspace-link" href={`${root}/account/evidence`}>{catalogCopy[locale].reviews}</Link>}
      {reviewAccess.data && <Link className="workspace-link" href={`${root}/account/master-catalog`}>{masterCopy[locale].admin}</Link>}
      <Link className="workspace-link" href={`${root}/account/rfqs`}>{procurementCopy[locale].requests}</Link>
      <Link className="workspace-link" href={`${root}/account/sourcing`}>{harvestCopy[locale].workspace}</Link>
      <Link className="workspace-link" href={`${root}/account/warehouses`}>{warehouseCopy[locale].title}</Link>
      <Link className="workspace-link" href={`${root}/account/manufacturing`}>{manufacturingCopy[locale].title}</Link>
      <Link className="workspace-link" href={`${root}/account/services`}>{servicesCopy[locale].title}</Link>
      <Link className="workspace-link" href={`${root}/account/research`}>{researchCopy[locale].title}</Link>
      <Link className="workspace-link" href={`${root}/account/analytics`}>{analyticsCopy[locale].title}</Link>
      <Link className="workspace-link" href={`${root}/account/billing`}>{billingCopy[locale].title}</Link>
      </nav></section>
      {statusText && <p className="mt-4" role="status">{statusText}</p>}
      {invitationResult.error && <p className="mt-4" role="alert">{team.loadError}</p>}
      {inbox.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-semibold">{team.invitations}</h2>
          <ul className="mt-4 grid gap-2">
            {inbox.map((invitation) => (
              <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] p-3">
                <span>{invitation.organisation_name}</span>
                <form action={acceptInvitation.bind(null, locale, invitation.id)}>
                  <SubmitButton label={team.accept} waiting={copy.waiting} />
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="mt-8">
        <h2 className="text-xl font-semibold">{copy.organisations}</h2>
        {error ? <p className="mt-4" role="alert">{copy.loadError}</p> : memberships?.length ? (
          <ul className="mt-4 grid gap-2">
            {memberships.map(({ organisation_id, role, organisations }) => {
              const organisation = Array.isArray(organisations) ? organisations[0] : organisations;
              if (!organisation?.name) return null;
              const outgoing = role === "owner"
                ? invitations.filter((invitation) => invitation.organisation_id === organisation_id)
                : [];
              return (
                <li key={organisation_id} className="rounded-lg border border-[var(--border)] p-3">
                  {organisation.name} <span className="ml-2 text-sm">{businessCopy[locale].roles[role as keyof typeof businessCopy.en.roles]}</span>
                  <Link className="mt-2 block w-fit underline" href={`${root}/account/dashboard/${organisation_id}`}>{locale==="hi"?"व्यवसाय डैशबोर्ड":"Business dashboard"}</Link>
                  <Link className="mt-2 block w-fit underline" href={`${root}/account/business/${organisation_id}`}>{businessCopy[locale].profile}</Link>
                  <Link className="mt-2 block w-fit underline" href={`${root}/account/supplier/${organisation_id}`}>{catalogCopy[locale].supplier}</Link>
                  {role === "owner" && (
                    <>
                      <Link className="mt-2 block w-fit underline" href={`${root}/account/audit/${organisation_id}`}>{auditCopy[locale].title}</Link>
                      <Link className="mt-2 block w-fit underline" href={`${root}/account/analytics?org=${organisation_id}`}>{analyticsCopy[locale].title}</Link>
                      <form className="mt-4 grid gap-3" action={inviteMember.bind(null, locale, organisation_id)}>
                        <label className="grid gap-2">
                          {team.email}
                          <input className="account-input" name="email" type="email" autoComplete="off" maxLength={254} required />
                        </label>
                        <p className="text-sm">{team.instructions}</p>
                        <SubmitButton label={team.invite} waiting={copy.waiting} />
                      </form>
                      {outgoing.length > 0 && (
                        <>
                          <p className="mt-4 font-medium">{team.outgoing}</p>
                          <ul className="mt-2 grid gap-3">
                            {outgoing.map((invitation) => (
                              <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-2">
                                <span className="break-all">{invitation.invitee_email}</span>
                                <form action={revokeInvitation.bind(null, locale, invitation.id)}>
                                  <SubmitButton label={team.revoke} waiting={copy.waiting} />
                                </form>
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        ) : <p className="mt-4">{copy.empty}</p>}
        <form className="mt-6 grid gap-3" action={createOrganisation.bind(null, locale)}>
          <label className="grid gap-2">
            {copy.name}
            <input className="account-input" name="name" minLength={2} maxLength={120} required />
          </label>
          <SubmitButton label={copy.create} waiting={copy.waiting} />
        </form>
      </section>
      <form className="mt-10" action={endSession.bind(null, locale)}>
        <SubmitButton label={copy.signout} waiting={copy.waiting} />
      </form>
    </main>
  );
}
