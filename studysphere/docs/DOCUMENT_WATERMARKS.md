# Download verification labels

The document card shows the current database verification status next to its title. The file returned by both the download and inline file routes is generated from the stored original at request time. This prevents the PDF viewer's save action from bypassing the status mark. No database migration or original-file rewrite is required.

- PDF: a dark green VERIFIED or amber UNVERIFIED badge in a small added top-right strip on the first page, including rotated pages. Original PDF page content and subsequent pages are preserved.
- DOCX: a right-aligned, coloured first body paragraph; existing headers and text remain in the copy, although pagination can shift.
- PPTX: a coloured top-right textbox on the first slide in the presentation's declared order; other slides are preserved. A badge can overlap source slide artwork if the source fills its top-right corner.
- TXT: a status line before the original text; plain text has no fixed page geometry.
- Legacy DOC and PPT: binary originals remain downloadable with a status-labelled filename. In-file stamps would require a separate compatible rendering/conversion service; the detail page explains the limitation.

All six formats retain their existing upload options and original download extensions. All filenames include the status at the time of the request. The private original is not changed; malformed/password-protected or oversized documents that cannot be stamped fail closed rather than serving an unstamped PDF/DOCX/PPTX. A review mark is not malware scanning or a digital signature; users can edit electronic files, and previously downloaded copies do not automatically reflect later moderation. Consult the website for current status.

Local validation: test both status values, first-page/first-slide placement, rotations, malformed data, bounded file reads, private access, and the preview/download routes. Before production, test real larger files, protected PDFs, and Office files with unusual layouts against isolated Vercel storage and deployment limits.
