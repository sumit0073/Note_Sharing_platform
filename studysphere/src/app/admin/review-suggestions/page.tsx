import { requireModeratorPageUser } from "@/lib/session";
import { ReviewSuggestions } from "@/components/review-suggestions";
export default async function Page() {
  await requireModeratorPageUser("/admin/review-suggestions");
  return (
    <>
      <h1 className="mb-4 font-serif text-3xl">Review suggestions</h1>
      <ReviewSuggestions />
    </>
  );
}
