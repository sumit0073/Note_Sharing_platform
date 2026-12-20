import { prisma } from "@/lib/db";
import { requireActivePageUser } from "@/lib/session";
import { profileSelect, serializeProfile } from "@/lib/profile";
import { ProfileSettings } from "./profile-form";
import { redirect } from "next/navigation";

export default async function ProfilePage({ searchParams }: PageProps<"/profile">) {
  const { section } = await searchParams;
  const user = await requireActivePageUser("/profile");
  const profile = await prisma.user.findUnique({
    where: { id: user.id },
    select: profileSelect,
  });
  if (!profile) redirect("/login");
  return <ProfileSettings initial={serializeProfile(profile)} role={user.role} initialSection={section === "roles" ? "roles" : "personal"} />;
}
