import { Workspace } from "@/components/workspace";
import { requireActivePageUser } from "@/lib/session";
import { MySuggestions } from "@/components/suggestion-list";
export default async function Page() {
  const user = await requireActivePageUser("/my-suggestions");
  return (
    <Workspace user={user} active="/my-suggestions">
      <h1 className="font-serif text-4xl">My suggestions</h1>
      <p className="text-muted">Track your corrections and contributions.</p>
      <MySuggestions />
    </Workspace>
  );
}
