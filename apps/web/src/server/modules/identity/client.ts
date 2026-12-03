import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { authConfig } from "./config";

export async function identityClient(writable = false) {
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
