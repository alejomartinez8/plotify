import type { BetterAuthPlugin } from "better-auth";
import {
  APIError,
  createAuthEndpoint,
  formCsrfMiddleware,
} from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { z } from "zod";
import { verifyPasswordLogin } from "@/lib/database/passwords";
import { translations } from "@/lib/translations";
import { PASSWORD_SIGN_IN_PATH } from "./config";

/**
 * Sign-in with the same password as the web app. Better Auth's own email and
 * password login would keep a second password in the MCP tables.
 */
export function passwordSignIn(options: {
  canSignIn: (email: string) => Promise<boolean>;
}) {
  return {
    id: "plotify-password",
    endpoints: {
      signInPlotifyPassword: createAuthEndpoint(
        PASSWORD_SIGN_IN_PATH,
        {
          method: "POST",
          use: [formCsrfMiddleware],
          body: z.object({ email: z.string(), password: z.string() }),
        },
        async (ctx) => {
          const login = await verifyPasswordLogin(
            ctx.body.email,
            ctx.body.password
          );
          if (!login) {
            throw new APIError("UNAUTHORIZED", {
              message: translations.password.invalidLogin,
            });
          }
          if (!(await options.canSignIn(login.email))) {
            throw new APIError("FORBIDDEN", {
              message: translations.password.adminRequired,
            });
          }

          const { internalAdapter } = ctx.context;
          const existing = await internalAdapter.findUserByEmail(login.email);
          const user =
            existing?.user ??
            (await internalAdapter.createUser(
              {
                email: login.email,
                name: login.name ?? login.email,
                emailVerified: true,
              },
              { method: "email-password" }
            ));
          const session = await internalAdapter.createSession(user.id);

          // The MCP plugin sees this cookie and resumes the connection
          await setSessionCookie(ctx, { session, user });
          return ctx.json({ success: true });
        }
      ),
    },
  } satisfies BetterAuthPlugin;
}
