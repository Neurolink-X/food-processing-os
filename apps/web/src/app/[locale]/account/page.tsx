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
import {safeQuoteReturn} from "../../../lib/quote-return";
import {accountJourney} from "../../../server/modules/identity/journey";
import {workspacePaths} from "../../../lib/workspace-roles";

import { acceptInvitation, inviteMember, revokeInvitation } from "../../../server/modules/identity/team-actions";

export const dynamic = "force-dynamic";

export default async function AccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ status?: string; next?:string }>;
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
  const { status,next:requestedNext } = await searchParams;
  const next=safeQuoteReturn(locale,requestedNext);
  const t=(en:string,hi:string)=>locale==="hi"?hi:en;
  const journey=await accountJourney(client,data.user.id);
  const hasBusiness=journey.business||journey.admin;
  const allowed=new Set(workspacePaths(journey));
  const notices: Record<string, string> = { ...copy.messages, ...team.messages };
  const statusText = status && Object.hasOwn(notices, status) ? notices[status] : undefined;

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <header className="workspace-heading fz-account-heading"><div><p className="text-sm font-semibold text-[var(--accent)]">{hasBusiness?t("Your workspace","आपका कार्यक्षेत्र"):t("Customer dashboard","ग्राहक डैशबोर्ड")}</p><h1 className="text-3xl font-semibold">{journey.admin?t("Administration account","प्रशासन खाता"):hasBusiness?copy.account:t("My account","मेरा खाता")}</h1><p className="mt-2 break-all text-[var(--muted)]">{data.user.email}</p><p className="text-sm">{t("Email verified","ईमेल सत्यापित")}</p></div><Link className="language-link" href={root}>{t("Back to home","होम पर वापस")}</Link></header>
      {!hasBusiness&&<section className="fz-personal-account mt-5"><h2 className="text-xl font-semibold">{t("Explore FoodZeno","FoodZeno देखें")}</h2><p>{t("Your account is ready. No organisation is needed to browse, explore suppliers or learn. A buying account is required when placing an order; business verification applies to relevant commercial activities.","आपका खाता तैयार है। ब्राउज़ करने या सीखने के लिए संगठन आवश्यक नहीं। ऑर्डर के लिए खरीद खाता और संबंधित व्यापार के लिए सत्यापन आवश्यक है।")}</p><nav className="fz-personal-links" aria-label={t("Personal account options","व्यक्तिगत खाता विकल्प")}><Link className="workspace-link" href={root+"/shop"}>{t("Browse food shop","खाद्य दुकान देखें")}</Link><Link className="workspace-link" href={root+"/quote"}>{t("Find suppliers","सप्लायर खोजें")}</Link><Link className="workspace-link" href={root+"/learn"}>{t("Knowledge centre","ज्ञान केंद्र")}</Link><Link className="workspace-link" href={root+"/account/rfqs"}>{t("Orders and quotes","ऑर्डर और कोटेशन")}</Link></nav></section>}
      {hasBusiness&&<section className="mt-5"><h2 className="text-xl font-semibold">{locale==="hi"?"व्यवसाय संचालन":"Business operations"}</h2><nav className="workspace-shortcuts" aria-label={locale==="hi"?"व्यवसाय संचालन":"Business operations"}>
      <Link className="workspace-link" href={`${root}/shop`}>{locale==="hi"?"खाद्य दुकान":"Food shop"}</Link>
      {allowed.has("/notifications")&&<Link className="workspace-link" href={`${root}/account/notifications`}>{locale==="hi"?"सूचना केंद्र":"Notification centre"}</Link>}
      {exportReviewAccess.data&&<Link className="workspace-link" href={`${root}/account/export-review`}>{settlementCopy[locale].reviewTitle}</Link>}
      {!controlAccess.error&&controlAccess.data&&Object.values(controlAccess.data).some(v=>v===true)&&<Link className="workspace-link" href={`${root}/account/control`}>{locale==="hi"?"प्रशासन केंद्र":"Administration centre"}</Link>}
      {modeAccess.data&&<Link className="workspace-link" href={`${root}/account/platform`}>{modeCopy[locale].title}</Link>}
      {reviewAccess.data && <Link className="workspace-link" href={`${root}/account/reviews`}>{businessCopy[locale].review}</Link>}
      {reviewAccess.data && <Link className="workspace-link" href={`${root}/account/evidence`}>{catalogCopy[locale].reviews}</Link>}
      {reviewAccess.data && <Link className="workspace-link" href={`${root}/account/master-catalog`}>{masterCopy[locale].admin}</Link>}
      {allowed.has("/rfqs")&&<Link className="workspace-link" href={`${root}/account/rfqs`}>{procurementCopy[locale].requests}</Link>}
      {allowed.has("/sourcing")&&<Link className="workspace-link" href={`${root}/account/sourcing`}>{harvestCopy[locale].workspace}</Link>}
      {allowed.has("/warehouses")&&<Link className="workspace-link" href={`${root}/account/warehouses`}>{warehouseCopy[locale].title}</Link>}
      {allowed.has("/manufacturing")&&<Link className="workspace-link" href={`${root}/account/manufacturing`}>{manufacturingCopy[locale].title}</Link>}
      {allowed.has("/services")&&<Link className="workspace-link" href={`${root}/account/services`}>{servicesCopy[locale].title}</Link>}
      {allowed.has("/research")&&<Link className="workspace-link" href={`${root}/account/research`}>{researchCopy[locale].title}</Link>}
      {allowed.has("/analytics")&&<Link className="workspace-link" href={`${root}/account/analytics`}>{analyticsCopy[locale].title}</Link>}
      {allowed.has("/billing")&&<Link className="workspace-link" href={`${root}/account/billing`}>{billingCopy[locale].title}</Link>}
      </nav></section>}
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
      <section id="business-setup" className="mt-8">
        <h2 className="text-xl font-semibold">{hasBusiness?copy.organisations:t("Buying or business account (optional)","खरीद या व्यवसाय खाता (वैकल्पिक)")}</h2>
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
                  {journey.members.some(m=>m.organisation_id===organisation_id)&&<Link className="mt-2 block w-fit underline" href={`${root}/account/dashboard/${organisation_id}`}>{locale==="hi"?"व्यवसाय डैशबोर्ड":"Business dashboard"}</Link>}
                  <Link className="mt-2 block w-fit underline" href={`${root}/account/business/${organisation_id}`}>{journey.members.some(m=>m.organisation_id===organisation_id&&m.kind)?businessCopy[locale].profile:t("Complete business registration","व्यवसाय पंजीकरण पूरा करें")}</Link>
                  {journey.members.some(m=>m.organisation_id===organisation_id&&["supplier","manufacturer"].includes(m.kind??""))&&<Link className="mt-2 block w-fit underline" href={`${root}/account/supplier/${organisation_id}`}>{catalogCopy[locale].supplier}</Link>}
                  {role === "owner" && journey.members.some(m=>m.organisation_id===organisation_id) && (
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
         ) : <p className="mt-4">{hasBusiness?copy.empty:t("Create a buying or business account when you need to transact or register a business.","लेनदेन या व्यवसाय पंजीकरण के समय खरीद या व्यवसाय खाता बनाएँ।")}</p>}
        <details className="fz-account-setup" open={Boolean(next||status==="invalid"||status==="organisation-error")}><summary>{t("Start buying or register a business","खरीद शुरू करें या व्यवसाय पंजीकृत करें")}</summary>
        <form className="mt-4 grid gap-3" action={createOrganisation.bind(null, locale)}>
          {next&&<input type="hidden" name="next" value={next}/>}
          {!next&&<fieldset className="fz-setup-choice"><legend>{t("What would you like to do?","आप क्या करना चाहते हैं?")}</legend><label><input type="radio" name="purpose" value="buying" defaultChecked required/><span><strong>{t("Shop or buy","खरीदें")}</strong><small>{t("Set up a buying account for orders.","ऑर्डर के लिए खरीद खाता बनाएँ।")}</small></span></label><label><input type="radio" name="purpose" value="business" required/><span><strong>{t("Register my business","व्यवसाय पंजीकृत करें")}</strong><small>{t("Buyer, supplier, manufacturer, farmer/FPO or service provider. Choose your business type next.","खरीदार, सप्लायर, निर्माता, किसान/FPO या सेवा प्रदाता। अगला चरण व्यवसाय प्रकार चुनना है।")}</small></span></label></fieldset>}
          <p className="text-sm">{t("Use your name for a buying account or your business name for commercial use. Seller and supplier permissions require the existing verification process.","खरीद के लिए अपना नाम या व्यवसाय के लिए व्यवसाय का नाम उपयोग करें। विक्रेता और सप्लायर अनुमति के लिए मौजूदा सत्यापन आवश्यक है।")}</p>
          <label className="grid gap-2">
            {copy.name}
            <input className="account-input" name="name" minLength={2} maxLength={120} required />
          </label>
          <SubmitButton label={next?t("Create and continue","बनाएँ और आगे बढ़ें"):t("Continue setup","सेटअप जारी रखें")} waiting={copy.waiting} />
        </form></details>
      </section>
      <form className="mt-10" action={endSession.bind(null, locale)}>
        <SubmitButton label={copy.signout} waiting={copy.waiting} />
      </form>
    </main>
  );
}
