import { degrees, PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { unzipSync, zipSync, strToU8 } from "fflate";
import { DOMParser, XMLSerializer } from "@xmldom/xmldom";
import path from "node:path";
import { MAX_FILE_SIZE } from "@/lib/constants";

const MAX_OUTPUT = MAX_FILE_SIZE + 2 * 1024 * 1024;
const MAX_OFFICE_EXPANDED = 100 * 1024 * 1024;
const MAX_XML = 12 * 1024 * 1024;
const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const P = "http://schemas.openxmlformats.org/presentationml/2006/main";
const A = "http://schemas.openxmlformats.org/drawingml/2006/main";
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const REL = "http://schemas.openxmlformats.org/package/2006/relationships";

export const documentMimeTypes = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ppt: "application/vnd.ms-powerpoint",
  txt: "text/plain; charset=utf-8",
} as const;
type FileType = keyof typeof documentMimeTypes;

export function verificationLabel(verified: boolean) {
  return verified ? "VERIFIED" : "UNVERIFIED";
}

export function hasEmbeddedWatermark(extension: string) {
  return ["pdf", "docx", "pptx", "txt"].includes(extension);
}

function stampText(verified: boolean) {
  return `StudySphere | ${verificationLabel(verified)}`;
}

function stampColor(verified: boolean) {
  return verified ? "166534" : "92400E";
}

async function stampPdf(bytes: Uint8Array, verified: boolean): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const page = doc.getPages()[0];
  if (!page) throw new Error("Empty PDF");
  const crop = page.getCropBox();
  const media = page.getMediaBox();
  const rotation = ((page.getRotation().angle % 360) + 360) % 360;
  if (![0, 90, 180, 270].includes(rotation) ||
      ![crop.x, crop.y, crop.width, crop.height, media.x, media.y, media.width, media.height].every(Number.isFinite) ||
      crop.width <= 0 || crop.height <= 0) throw new Error("Unsupported page geometry");
  const visualWidth = rotation === 90 || rotation === 270 ? crop.height : crop.width;
  const visualHeight = rotation === 90 || rotation === 270 ? crop.width : crop.height;
  if (visualWidth < 40) throw new Error("Page is too narrow");
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const label = stampText(verified);
  const fontSize = Math.min(11, (visualWidth - 16) / (font.widthOfTextAtSize(label, 1) + 2));
  const strip = 2 * 7 + fontSize + 6;
  const expanded = { ...crop };
  // Grow only the first page in its displayed top direction; preserve the
  // original content, annotations, crop origin, and other pages.
  if (rotation === 0) expanded.height += strip;
  if (rotation === 90) { expanded.x -= strip; expanded.width += strip; }
  if (rotation === 180) { expanded.y -= strip; expanded.height += strip; }
  if (rotation === 270) expanded.width += strip;
  const minX = Math.min(media.x, expanded.x), minY = Math.min(media.y, expanded.y);
  const maxX = Math.max(media.x + media.width, expanded.x + expanded.width);
  const maxY = Math.max(media.y + media.height, expanded.y + expanded.height);
  page.setMediaBox(minX, minY, maxX - minX, maxY - minY);
  page.setCropBox(expanded.x, expanded.y, expanded.width, expanded.height);

  // Convert displayed coordinates (u,v) from the original crop box into PDF
  // user-space coordinates, including rotated and offset pages.
  const at = (u: number, v: number) => {
    switch (rotation) {
      case 90: return { x: crop.x + crop.width - v, y: crop.y + u };
      case 180: return { x: crop.x + crop.width - u, y: crop.y + crop.height - v };
      case 270: return { x: crop.x + v, y: crop.y + crop.height - u };
      default: return { x: crop.x + u, y: crop.y + v };
    }
  };
  const badgeWidth = font.widthOfTextAtSize(label, fontSize) + 12;
  const left = visualWidth - badgeWidth - 5;
  const rotate = degrees(rotation);
  const hex = stampColor(verified);
  const fill = rgb(...[0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]);
  page.drawRectangle({ ...at(0, visualHeight), width: visualWidth, height: strip, rotate, color: rgb(1, 1, 1) });
  page.drawRectangle({ ...at(left, visualHeight + 5), width: badgeWidth, height: strip - 10, rotate, color: fill });
  page.drawText(label, { ...at(left + 6, visualHeight + 8), font, size: fontSize, color: rgb(1, 1, 1), rotate });
  return doc.save();
}

function officeParts(bytes: Uint8Array) {
  let total = 0;
  const seen = new Set<string>();
  return unzipSync(bytes, { filter: info => {
    if (seen.size >= 5000 || seen.has(info.name) || info.name.includes("\\") || info.name.includes("\0") ||
        info.name.startsWith("/") || info.name.split("/").some(part => part === ".." || part === "__proto__" || part === "constructor" || part === "prototype")) {
      throw new Error("Unsafe Office archive");
    }
    seen.add(info.name);
    total += info.originalSize;
    if (!Number.isSafeInteger(total) || total > MAX_OFFICE_EXPANDED) throw new Error("Office archive too large");
    return true;
  } });
}

function parseXml(data: Uint8Array | undefined) {
  if (!data || data.length > MAX_XML) throw new Error("Missing or oversized XML");
  const xml = new TextDecoder("utf-8", { fatal: true }).decode(data);
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error("XML entities are not allowed");
  return new DOMParser({ onError: (level, message) => {
    if (level !== "warning") throw new Error(message);
  } }).parseFromString(xml, "application/xml");
}

function fragment(xml: string) {
  return parseXml(strToU8(xml)).documentElement!;
}

function xmlBytes(doc: ReturnType<typeof parseXml>) {
  return strToU8(new XMLSerializer().serializeToString(doc));
}

function stampDocx(bytes: Uint8Array, verified: boolean): Uint8Array {
  const parts = officeParts(bytes);
  const doc = parseXml(parts["word/document.xml"]);
  const body = doc.getElementsByTagNameNS(W, "body").item(0);
  if (!body) throw new Error("Unsupported Word document");
  // Use a first body paragraph, not a repeating header. This keeps existing
  // headers/footers intact and avoids covering any existing text.
  const para = fragment(`<w:p xmlns:w="${W}"><w:pPr><w:spacing w:before="0" w:after="100"/><w:jc w:val="right"/><w:keepNext/></w:pPr><w:r><w:rPr><w:b/><w:color w:val="FFFFFF"/><w:sz w:val="22"/><w:shd w:val="clear" w:color="auto" w:fill="${stampColor(verified)}"/></w:rPr><w:t xml:space="preserve">  ${stampText(verified)}  </w:t></w:r></w:p>`);
  body.insertBefore(doc.importNode(para, true), body.firstChild);
  parts["word/document.xml"] = xmlBytes(doc);
  return zipSync(parts, { level: 1 });
}

function stampPptx(bytes: Uint8Array, verified: boolean): Uint8Array {
  const parts = officeParts(bytes);
  const presentation = parseXml(parts["ppt/presentation.xml"]);
  const relationships = parseXml(parts["ppt/_rels/presentation.xml.rels"]);
  const list = presentation.getElementsByTagNameNS(P, "sldIdLst").item(0);
  const first = list?.getElementsByTagNameNS(P, "sldId").item(0);
  const slideRel = first?.getAttributeNS(R, "id");
  const rel = Array.from(relationships.getElementsByTagNameNS(REL, "Relationship")).find(e => e.getAttribute("Id") === slideRel && e.getAttribute("Type")?.endsWith("/slide") && e.getAttribute("TargetMode") !== "External");
  const target = rel?.getAttribute("Target");
  if (!target) throw new Error("First slide unavailable");
  const slidePath = target.startsWith("/") ? path.posix.normalize(target.slice(1)) : path.posix.normalize(path.posix.join("ppt", target));
  if (!/^ppt\/slides\/[^/]+\.xml$/.test(slidePath)) throw new Error("Invalid slide relationship");
  const size = presentation.getElementsByTagNameNS(P, "sldSz").item(0);
  const width = Number(size?.getAttribute("cx"));
  const height = Number(size?.getAttribute("cy"));
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0) throw new Error("Invalid slide size");
  const slide = parseXml(parts[slidePath]);
  const tree = slide.getElementsByTagNameNS(P, "spTree").item(0);
  if (!tree) throw new Error("Invalid slide");
  const ids = Array.from(slide.getElementsByTagNameNS(P, "cNvPr")).map(n => Number(n.getAttribute("id"))).filter(Number.isSafeInteger);
  const id = Math.max(0, ...ids) + 1;
  if (!Number.isSafeInteger(id) || id > 4294967295) throw new Error("Invalid shape ID");
  const badgeWidth = Math.min(Math.floor(width * 0.45), 2800000), badgeHeight = Math.min(Math.floor(height * 0.12), 420000);
  const margin = Math.min(100000, Math.floor(width * 0.02), Math.floor(height * 0.02));
  const xpos = width - badgeWidth - margin;
  const textSize = Math.max(600, Math.min(1200, Math.floor(badgeWidth / 2000)));
  // Shape is a normal, printable component of the first slide. Put it at
  // top-right in z-order and preserve all source artwork.
  const shape = fragment(`<p:sp xmlns:p="${P}" xmlns:a="${A}"><p:nvSpPr><p:cNvPr id="${id}" name="StudySphere verification status"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${xpos}" y="${margin}"/><a:ext cx="${badgeWidth}" cy="${badgeHeight}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="${stampColor(verified)}"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr><p:txBody><a:bodyPr anchor="ctr" lIns="30000" tIns="0" rIns="30000" bIns="0" wrap="none"/><a:lstStyle/><a:p><a:pPr algn="ctr"/><a:r><a:rPr lang="en-US" sz="${textSize}" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:rPr><a:t>${stampText(verified)}</a:t></a:r></a:p></p:txBody></p:sp>`);
  const ext = Array.from(tree.childNodes).find(n => n.nodeType === 1 && n.namespaceURI === P && n.localName === "extLst") ?? null;
  tree.insertBefore(slide.importNode(shape, true), ext);
  parts[slidePath] = xmlBytes(slide);
  return zipSync(parts, { level: 1 });
}

function stampTextFile(bytes: Uint8Array, verified: boolean): Uint8Array {
  const label = stampText(verified) + "\r\n\r\n";
  let bom = 0;
  let header: Uint8Array;
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    bom = 2; header = Buffer.from(label, "utf16le");
  } else if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    bom = 2; header = Buffer.from(label, "utf16le").swap16();
  } else {
    if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) bom = 3;
    header = strToU8(label);
  }
  return Buffer.concat([bytes.subarray(0, bom), header, bytes.subarray(bom)]);
}

async function readBounded(stream: ReadableStream): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!(value instanceof Uint8Array)) throw new Error("Invalid data stream");
      size += value.length;
      if (size > MAX_FILE_SIZE) throw new Error("Source file too large");
      chunks.push(value);
    }
    return Buffer.concat(chunks, size);
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}

function streamBytes(bytes: Uint8Array) {
  let offset = 0;
  return new ReadableStream<Uint8Array>({ pull(controller) {
    if (offset >= bytes.length) { controller.close(); return; }
    const end = Math.min(bytes.length, offset + 64 * 1024);
    controller.enqueue(bytes.subarray(offset, end));
    offset = end;
  } });
}

/** Generate a fresh status copy without changing the stored original. */
export async function watermarkedDownload(stream: ReadableStream, extension: string, verified: boolean) {
  if (!Object.hasOwn(documentMimeTypes, extension)) {
    await stream.cancel().catch(() => {});
    throw new Error("Unsupported document format");
  }
  const kind = extension as FileType;
  const bytes = await readBounded(stream);
  let output: Uint8Array;
  switch (kind) {
    case "pdf": output = await stampPdf(bytes, verified); break;
    case "docx": output = stampDocx(bytes, verified); break;
    case "pptx": output = stampPptx(bytes, verified); break;
    case "txt": output = stampTextFile(bytes, verified); break;
    default:
      // Legacy binary Microsoft Office documents cannot be safely edited
      // here. Preserve them, and label their download filename instead.
      if (bytes.length < 8 || ![0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1].every((v, i) => bytes[i] === v)) throw new Error("Invalid legacy document");
      output = bytes;
  }
  if (output.length > MAX_OUTPUT) throw new Error("Result file too large");
  const contentType = kind === "txt" && ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff))
    ? "text/plain; charset=utf-16" : documentMimeTypes[kind];
  return { stream: streamBytes(output), contentType };
}
