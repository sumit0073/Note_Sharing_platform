export const profileSelect = {
  name: true,
  email: true,
  emailVerified: true,
  department: true,
  semester: true,
  bio: true,
  institution: true,
  program: true,
  designation: true,
  teachingExperience: true,
} as const;

export type ProfileDetails = {
  name: string;
  email: string;
  emailVerified: boolean;
  department: string | null;
  semester: number | null;
  bio: string | null;
  institution: string | null;
  program: string | null;
  designation: string | null;
  teachingExperience: string | null;
};

export function serializeProfile(profile: Omit<ProfileDetails, "emailVerified"> & { emailVerified: Date | null }): ProfileDetails {
  return { ...profile, emailVerified: profile.emailVerified !== null };
}
