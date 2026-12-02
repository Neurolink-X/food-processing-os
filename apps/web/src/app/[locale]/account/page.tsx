import { notFound, redirect } from "next/navigation";
import { SubmitButton } from "../../../components/submit-button";
import { identityCopy } from "../../../locales/identity";
import { isLocale } from "../../../locales/messages";
import { createOrganisation, endSession } from "../../../server/modules/identity/actions";
import { identityClient } from "../../../server/modules/identity/client";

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

  const { data: memberships, error } = await client
    .from("organisation_memberships")
    .select("organisation_id, role, organisations(name)")
    .eq("user_id", data.user.id)
    .order("created_at");

  const copy = identityCopy[locale];
  const { status } = await searchParams;
  const statusText = status && Object.hasOwn(copy.messages, status)
    ? copy.messages[status as keyof typeof copy.messages]
    : undefined;

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-3xl font-semibold">{copy.account}</h1>
      <p className="mt-2 break-all">{data.user.email}</p>
      {statusText && <p className="mt-4" role="status">{statusText}</p>}
      <section className="mt-8">
        <h2 className="text-xl font-semibold">{copy.organisations}</h2>
        {error ? <p className="mt-4" role="alert">{copy.loadError}</p> : memberships?.length ? (
          <ul className="mt-4 grid gap-2">
            {memberships.map(({ organisation_id, role, organisations }) => {
              const organisation = Array.isArray(organisations) ? organisations[0] : organisations;
              if (!organisation?.name) return null;
              return (
                <li key={organisation_id} className="rounded-lg border border-[var(--border)] p-3">
                  {organisation.name} <span className="ml-2 text-sm">{role === "owner" ? copy.roles.owner : copy.roles.member}</span>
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
