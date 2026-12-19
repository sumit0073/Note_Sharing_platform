import { describe, expect, it, vi } from "vitest";
import { PDFDocument, degrees } from "pdf-lib";
import { strToU8, unzipSync, zipSync } from "fflate";
import { watermarkedDownload } from "@/lib/document-watermark";
import { MAX_FILE_SIZE } from "@/lib/constants";

function stream(bytes: Uint8Array) {
  return new ReadableStream<Uint8Array>({ start(c) { c.enqueue(bytes); c.close(); } });
}
async function output(bytes: Uint8Array, type: string, verified: boolean) {
  const result = await watermarkedDownload(stream(bytes), type, verified);
  return { bytes: new Uint8Array(await new Response(result.stream).arrayBuffer()), contentType: result.contentType };
}
const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const P = "http://schemas.openxmlformats.org/presentationml/2006/main";
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const REL = "http://schemas.openxmlformats.org/package/2006/relationships";
const textAt = (parts: Record<string, Uint8Array>, p: string) => new TextDecoder().decode(parts[p]);

describe("verification-stamped copies", () => {
  it.each([0, 90, 180, 270])("adds the strip to the displayed top of only the first page at rotation %i", async angle => {
    const pdf = await PDFDocument.create();
    const first = pdf.addPage([400, 600]);
    first.setCropBox(10, 20, 350, 550);
    first.setRotation(degrees(angle));
    first.drawText("Original first page");
    const second = pdf.addPage([420, 620]); second.drawText("Original second page");
    const input = await pdf.save();
    const original = input.slice();
    const { bytes, contentType } = await output(input, "pdf", angle === 0);
    const result = await PDFDocument.load(bytes);
    expect(contentType).toBe("application/pdf");
    expect(input).toEqual(original);
    expect(result.getPageCount()).toBe(2);
    const box = result.getPages()[0].getCropBox();
    if (angle === 90 || angle === 270) {
      expect(box.width).toBeGreaterThan(350);
      expect(box.height).toBe(550);
    } else {
      expect(box.width).toBe(350);
      expect(box.height).toBeGreaterThan(550);
    }
    expect(result.getPages()[0].getRotation().angle).toBe(angle);
    expect(result.getPages()[1].getSize()).toEqual({ width: 420, height: 620 });
  });

  it.each([false, true])("adds a first, right-aligned paragraph to DOCX (verified=%s)", async verified => {
    const original = `<w:document xmlns:w="${W}"><w:body><w:p><w:r><w:t>Original body</w:t></w:r></w:p><w:sectPr/></w:body></w:document>`;
    const source = zipSync({ "word/document.xml": strToU8(original), "word/header1.xml": strToU8("untouched header"), "[Content_Types].xml": strToU8("untouched") });
    const snapshot = source.slice();
    const { bytes, contentType } = await output(source, "docx", verified);
    const result = unzipSync(bytes);
    const xml = textAt(result, "word/document.xml");
    expect(xml).toContain('w:jc w:val="right"');
    expect(xml).toContain(verified ? "StudySphere | VERIFIED" : "StudySphere | UNVERIFIED");
    expect(xml.indexOf("StudySphere |")).toBeLessThan(xml.indexOf("Original body"));
    expect(textAt(result, "word/header1.xml")).toBe("untouched header");
    expect(source).toEqual(snapshot);
    expect(contentType).toContain("wordprocessingml");
  });

  it.each([false, true])("stamps the actual first PPTX slide in presentation order (verified=%s)", async verified => {
    const slideXml = `<p:sld xmlns:p="${P}"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name="Group"/></p:nvGrpSpPr><p:grpSpPr/><p:sp><p:nvSpPr><p:cNvPr id="5" name="Original"/></p:nvSpPr></p:sp><p:extLst/></p:spTree></p:cSld></p:sld>`;
    const source = zipSync({
      "ppt/presentation.xml": strToU8(`<p:presentation xmlns:p="${P}" xmlns:r="${R}"><p:sldIdLst><p:sldId id="256" r:id="rId7"/><p:sldId id="257" r:id="rId8"/></p:sldIdLst><p:sldSz cx="9144000" cy="5143500"/></p:presentation>`),
      "ppt/_rels/presentation.xml.rels": strToU8(`<Relationships xmlns="${REL}"><Relationship Id="rId7" Type="${R}/slide" Target="slides/slide9.xml"/><Relationship Id="rId8" Type="${R}/slide" Target="slides/slide1.xml"/></Relationships>`),
      "ppt/slides/slide9.xml": strToU8(slideXml), "ppt/slides/slide1.xml": strToU8(slideXml),
    });
    const snapshot = source.slice();
    const { bytes, contentType } = await output(source, "pptx", verified);
    const result = unzipSync(bytes);
    const xml = textAt(result, "ppt/slides/slide9.xml");
    expect(xml).toContain(verified ? "StudySphere | VERIFIED" : "StudySphere | UNVERIFIED");
    expect(xml).toContain('id="6"');
    expect(xml.indexOf("StudySphere |")).toBeLessThan(xml.indexOf("<p:extLst"));
    expect(textAt(result, "ppt/slides/slide1.xml")).toBe(slideXml);
    expect(source).toEqual(snapshot);
    expect(contentType).toContain("presentationml");
  });

  it("preserves TXT content and byte order marks", async () => {
    const utf8 = new Uint8Array(Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from("Original text")]));
    const result = await output(utf8, "txt", true);
    expect(Array.from(result.bytes.subarray(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(result.bytes)).toBe("StudySphere | VERIFIED\r\n\r\nOriginal text");
    const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("Original text", "utf16le")]);
    const next = await output(utf16, "txt", false);
    expect(new TextDecoder("utf-16le").decode(next.bytes)).toBe("StudySphere | UNVERIFIED\r\n\r\nOriginal text");
  });

  it.each(["doc", "ppt"])("preserves the original legacy %s file", async type => {
    const bytes = Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 1, 2, 3]);
    expect((await output(bytes, type, false)).bytes).toEqual(bytes);
  });

  it("fails closed for corrupt PDFs, fake legacy containers and malformed Office packages", async () => {
    const junk = strToU8("not a valid file");
    await expect(output(junk, "pdf", true)).rejects.toThrow();
    await expect(output(junk, "doc", true)).rejects.toThrow();
    await expect(output(junk, "pptx", false)).rejects.toThrow();
    await expect(output(zipSync({ "word/document.xml": strToU8('<!DOCTYPE x [<!ENTITY e "x">]><x/>') }), "docx", false)).rejects.toThrow();
  });

  it("cancels a stream that exceeds the upload size bound", async () => {
    const cancel = vi.fn();
    const large = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new Uint8Array(MAX_FILE_SIZE + 1)); }, cancel });
    await expect(watermarkedDownload(large, "pdf", true)).rejects.toThrow("too large");
    expect(cancel).toHaveBeenCalledOnce();
  });
});
