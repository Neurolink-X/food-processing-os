import {cache} from "react";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { authConfig } from "./config";

async function createIdentityClient(writable: boolean) {
  const config = authConfig();
  if (!config) return null;

  const jar = await cookies();
  return createServerClient(config.url, config.key, {
    cookieOptions: { httpOnly: true, secure: config.secureCookies },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (items) => {
        if (writable) {
          for (const { name, value, options } of items) jar.set(name, value, options);
        }
      },
    },
  });
}

// Only React server-render memoization; never a shared cache of user credentials or permissions.
const renderClient=cache(()=>createIdentityClient(false));
export function identityClient(writable=false){return writable?createIdentityClient(true):renderClient();}
type Client=NonNullable<Awaited<ReturnType<typeof identityClient>>>;
export const verifiedSession=cache((client:Client)=>client.auth.getUser());
export const renderPlatformAccess=cache(async(client:Client)=>await client.rpc("platform_access"));
