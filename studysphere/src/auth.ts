import NextAuth, { CredentialsSignin } from "next-auth";
import { ROLES, type Role } from "@/lib/constants";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { prisma } from "@/lib/db";
import { loginSchema } from "@/lib/validations";
import { verifyTurnstileToken } from "@/lib/turnstile";
import {
  authRedirectBase,
  canonicalAppOrigin,
  ensureProductionAuthUrl,
  isLocalOrigin,
} from "@/lib/app-origin";

ensureProductionAuthUrl();

/** Thrown when Turnstile Siteverify fails — maps to a friendly login message. */
export class TurnstileSignin extends CredentialsSignin {
  code = "turnstile";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        turnstileToken: { label: "Turnstile", type: "text" },
      },
      authorize: async (credentials) => {
        const turnstileOk = await verifyTurnstileToken(credentials?.turnstileToken);
        if (!turnstileOk) {
          throw new TurnstileSignin();
        }

        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email.toLowerCase() },
        });
        if (!user || !ROLES.includes(user.role as Role)) return null;

        const valid = await compare(parsed.data.password, user.passwordHash);
        if (!valid) return null;

        if (user.status === "SUSPENDED") {
          throw new Error("This account has been suspended.");
        }
        if (user.status === "PENDING_VERIFICATION" || !user.emailVerified) {
          throw new Error("Please verify your email before signing in.");
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role as Role,
          status: user.status,
          sessionVersion: user.sessionVersion,
        };
      },
    }),
  ],
  callbacks: {
    async redirect({ url, baseUrl }) {
      const safeBase = authRedirectBase(baseUrl);
      if (url.startsWith("/")) return `${safeBase}${url}`;
      try {
        const next = new URL(url);
        if (isLocalOrigin(next.origin)) {
          if (process.env.NODE_ENV === "production") {
            return `${safeBase}${next.pathname}${next.search}`;
          }
          return `${next.origin}${next.pathname}${next.search}`;
        }
        const allowed = new Set([
          safeBase,
          canonicalAppOrigin(),
          "https://www.studysphere.space",
          "https://studysphere.space",
        ]);
        if (allowed.has(next.origin)) return next.toString();
      } catch {
        /* fall through */
      }
      return safeBase;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id!;
        token.role = user.role;
        token.status = user.status;
        token.sessionVersion = user.sessionVersion;
      }
      // Missing versions (sessions issued before revocation support) fail closed.
      if (!token.id || !Number.isInteger(token.sessionVersion)) return null;
      const current = await prisma.user.findUnique({
        where: { id: token.id },
        select: { sessionVersion: true },
      });
      if (!current || current.sessionVersion !== token.sessionVersion) return null;
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.id);
        session.user.role = token.role as Role;
        session.user.status = String(token.status);
      }
      return session;
    },
  },
});
