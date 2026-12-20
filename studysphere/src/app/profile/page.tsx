import { prisma } from "@/lib/db";
import { requireActivePageUser } from "@/lib/session";
import Link from "next/link";
import { Appearance } from "@/components/appearance";
import { Workspace } from "@/components/workspace";
import { ProfileForm } from "./profile-form";

export default async function ProfilePage() {
  const sessionUser = await requireActivePageUser("/profile");
  const profile = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      name: true,
      department: true,
      semester: true,
      bio: true,
    },
  });

  return (
    <Workspace user={sessionUser} active="/profile">
      <section className="max-w-3xl rounded-2xl border bg-paper p-6">
        <h1 className="font-serif text-4xl">Profile &amp; settings</h1>
        <p className="mt-2 text-muted">
          {sessionUser.email} · {sessionUser.role.replaceAll("_", " ")}
        </p>
        <div className="my-4 flex flex-wrap gap-2">
          <Link
            href="/profile/applications"
            className="rounded-full border px-4 py-2 text-forest"
          >
            Role applications
          </Link>
          <Link href="/guidelines" className="rounded-full border px-4 py-2">
            Guidelines
          </Link>
          <Link
            href="/forgot-password"
            className="rounded-full border px-4 py-2"
          >
            Reset password
          </Link>
        </div>
        <ProfileForm
          initial={{
            name: profile?.name ?? sessionUser.name ?? "",
            department: profile?.department ?? null,
            semester: profile?.semester ?? null,
            bio: profile?.bio ?? null,
          }}
        />
        <div className="mt-8 border-t pt-6">
          <Appearance />
        </div>
      </section>
    </Workspace>
  );
}
