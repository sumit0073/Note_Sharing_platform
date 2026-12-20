import {
  Bell,
  BookOpen,
  Bookmark,
  ClipboardList,
  FileUp,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  LifeBuoy,
  LogIn,
  MessageSquareText,
  Search,
  UserRound,
  UserRoundPlus,
} from "lucide-react";
import type { NavigationIcon as IconName } from "@/lib/workspace-navigation";

const icons = {
  dashboard: LayoutDashboard,
  explore: BookOpen,
  search: Search,
  bookmark: Bookmark,
  uploads: FolderOpen,
  upload: FileUp,
  suggestions: MessageSquareText,
  notifications: Bell,
  profile: UserRound,
  guidelines: ClipboardList,
  support: LifeBuoy,
  login: LogIn,
  register: UserRoundPlus,
} as const;

export function NavigationIcon({
  name,
  className = "h-5 w-5 shrink-0",
}: {
  name?: IconName;
  className?: string;
}) {
  const Icon = name ? icons[name] : GraduationCap;
  return <Icon className={className} aria-hidden="true" />;
}
