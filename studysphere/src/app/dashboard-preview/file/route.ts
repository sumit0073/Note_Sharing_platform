import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
export async function GET() {
  if (process.env.VERCEL_ENV === "production") return new Response(null, { status: 404 });
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  for (let i = 1; i <= 12; i++) {
    const page = pdf.addPage([612, 792]);
    page.drawText("StudySphere | Sample reader document", { x: 45, y: 730, size: 20, font: bold, color: rgb(.1, .36, .27) });
    page.drawText(`Page ${i} of 12`, { x: 45, y: 685, size: 18, font });
    page.drawText("This PDF is generated for the dashboard preview only.", { x: 45, y: 640, size: 13, font });
    page.drawText("Use the reader controls to advance a page, then return to your dashboard.", { x: 45, y: 610, size: 12, font });
    page.drawText("Your reading position should be updated in Continue reading.", { x: 45, y: 580, size: 12, font });
  }
  const bytes = await pdf.save();
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "application/pdf", "Cache-Control": "no-store" } });
}
