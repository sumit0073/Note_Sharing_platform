import { notFound } from "next/navigation";
import { requireActivePageUser } from "@/lib/session";
import { canSubmitRevision } from "@/lib/permissions";
import UploadForm from "./upload-form";
export default async function UploadPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
 const user = await requireActivePageUser("/upload");
 const { revisionOf } = await searchParams;
 if (revisionOf && (typeof revisionOf !== "string" || !canSubmitRevision(user.role))) notFound();
 return <UploadForm revisionOfId={typeof revisionOf === "string" ? revisionOf : undefined} />;
}
