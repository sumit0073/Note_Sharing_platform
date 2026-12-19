import { DefaultSession } from "next-auth";
import type { Role } from "@/lib/constants";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
      status: string;
    } & DefaultSession["user"];
  }

  interface User {
    sessionVersion: number;
    role: Role;
    status: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    sessionVersion: number;
    id: string;
    role: Role;
    status: string;
  }
}
