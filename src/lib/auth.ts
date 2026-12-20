import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware, isAPIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";

import { prisma } from "../../lib/prisma";
import { bolehMencobaLogin, hapusHitunganLogin } from "./batas-login";
import { alamatKlien, catatKejadian, samarkanEmail } from "./log-keamanan";

const RUTE_LOGIN = "/sign-in/email";

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  session: {
    storeSessionInDatabase: true,
    cookieCache: {
      enabled: false,
    },
  },
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    },
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: true,
        defaultValue: "PENGGUNA",
        input: false,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => ({
          data: {
            ...user,
            role: "PENGGUNA",
          },
        }),
      },
    },
  },
  // Batas per alamat IP, hanya untuk permintaan ke endpoint /api/auth.
  rateLimit: {
    enabled: true, // bawaan hanya aktif di produksi
    storage: "database", // memori tidak dipakai bersama antar-instance
    window: 60,
    max: 100,
    customRules: {
      [RUTE_LOGIN]: { window: 60, max: 5 },
    },
  },
  // Hook juga berjalan untuk auth.api, sehingga formulir /masuk ikut dibatasi.
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== RUTE_LOGIN) return;

      const email = String(ctx.body?.email ?? "");

      if (!(await bolehMencobaLogin(email))) {
        catatKejadian("login_dibatasi", {
          email: samarkanEmail(email),
          ip: alamatKlien(ctx.headers),
          rute: ctx.path,
        });

        throw new APIError("TOO_MANY_REQUESTS", {
          message: "Too many requests. Please try again later.",
        });
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== RUTE_LOGIN) return;

      const email = String(ctx.body?.email ?? "");

      if (isAPIError(ctx.context.returned)) {
        catatKejadian("login_gagal", {
          email: samarkanEmail(email),
          ip: alamatKlien(ctx.headers),
          rute: ctx.path,
        });
      } else {
        await hapusHitunganLogin(email);
        catatKejadian("login_berhasil", {
          email: samarkanEmail(email),
          ip: alamatKlien(ctx.headers),
          rute: ctx.path,
        });
      }
    }),
  },
  plugins: [nextCookies()],
});
