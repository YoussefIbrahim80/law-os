// Client-side contract text extraction for §8. DYNAMICALLY imported by the page (only when a file is
// chosen) so pdf.js + mammoth never bloat the initial bundle.
//
// pdf.js runs on the MAIN THREAD here — NOT in a Web Worker. The side-effect import below registers
// globalThis.pdfjsWorker.WorkerMessageHandler, and pdf.js uses that main-thread handler instead of
// spawning a Worker. Why: some real browser environments (extensions, strict privacy settings) block or
// fail Worker creation, which made getDocument throw "Could not read the file" for a user while DOCX
// extraction (mammoth, also main-thread) worked fine. A contract is small, so main-thread parsing is
// fast, and this removes an entire class of environment-specific worker failures (no /public worker
// file, no worker version-mismatch, no module-worker browser-support concerns).

import * as pdfjs from "pdfjs-dist";
import mammoth from "mammoth";
// Registers globalThis.pdfjsWorker (main-thread WorkerMessageHandler) — see the note above.
import "pdfjs-dist/build/pdf.worker.min.mjs";

// Polyfill async iteration on ReadableStream for older Safari (< 17.4). pdf.js's getTextContent runs
// `for await (const value of readableStream)`, but Safari before 17.4 lacks
// ReadableStream.prototype[Symbol.asyncIterator] — which threw, on a real user's Safari,
// "undefined is not a function (near '...value of readableStream...')". Restore it via getReader().
if (typeof ReadableStream !== "undefined") {
  const proto = ReadableStream.prototype as ReadableStream<unknown> & { [Symbol.asyncIterator]?: unknown };
  if (!proto[Symbol.asyncIterator]) {
    proto[Symbol.asyncIterator] = function (this: ReadableStream<unknown>) {
      const reader = this.getReader();
      return {
        next: () => reader.read(),
        return: (value?: unknown) => {
          reader.releaseLock();
          return Promise.resolve({ value, done: true });
        },
        [Symbol.asyncIterator]() {
          return this;
        },
      };
    };
  }
}

// Legacy binary .doc (OLE/CFB) is NOT supported: mammoth parses only .docx (Office Open XML) and THROWS
// on a binary .doc, so advertising it would fail 100% of the time. Users with a .doc save as PDF/DOCX.
export const SUPPORTED_EXTENSIONS = ["pdf", "docx"] as const;

export function fileExtension(name: string): string {
  return name.split(".").pop()?.toLowerCase() ?? "";
}

/** Extract plain text from a PDF/DOCX File. Returns "" when nothing could be extracted (e.g. a scanned
 *  PDF with no text layer, or an unsupported extension) so the caller can fall back to paste. Throws
 *  only on a hard read failure the caller surfaces as "couldn't read the file". */
export async function extractTextFromFile(file: File): Promise<string> {
  const ext = fileExtension(file.name);
  const buffer = await file.arrayBuffer();
  if (ext === "pdf") return extractPdf(buffer);
  if (ext === "docx") return extractDocx(buffer);
  return "";
}

async function extractPdf(data: ArrayBuffer): Promise<string> {
  const loadingTask = pdfjs.getDocument({ data });
  const doc = await loadingTask.promise;
  try {
    const parts: string[] = [];
    for (let i = 1; i <= doc.numPages; i += 1) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const line = content.items
        .map((it) => (typeof (it as { str?: unknown }).str === "string" ? (it as { str: string }).str : ""))
        .join(" ");
      parts.push(line);
      page.cleanup();
    }
    return parts.join("\n\n").replace(/[ \t]+\n/g, "\n").trim();
  } finally {
    // The loading task owns the worker/document lifecycle in pdfjs v6.
    await loadingTask.destroy();
  }
}

async function extractDocx(arrayBuffer: ArrayBuffer): Promise<string> {
  // mammoth reads .docx (Office Open XML) only. Legacy binary .doc is not routed here (it is no longer
  // an advertised/accepted type) because mammoth throws on OLE binaries rather than returning "".
  const { value } = await mammoth.extractRawText({ arrayBuffer });
  return (value ?? "").trim();
}
