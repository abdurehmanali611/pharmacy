/** Helpers for scanned documents (images or PDFs) that are stored as a URL. */

export const DOCUMENT_ACCEPT = "image/*,application/pdf,.pdf";

export function isPdfUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return /\.pdf($|[?#])/i.test(url);
}

/**
 * Print a stored document: the file is fetched, put in a hidden frame of this page and printed
 * from there, so it works for scanned PDFs and for photos of an invoice. If the file cannot be
 * fetched (blocked by the host), it opens in a new tab where it can be printed by hand.
 */
export async function printDocument(url: string): Promise<void> {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Could not load the document");
    const blob = await response.blob();
    const pdf = isPdfUrl(url) || blob.type === "application/pdf";
    const objectUrl = URL.createObjectURL(pdf ? new Blob([blob], { type: "application/pdf" }) : blob);

    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    const cleanup = () => {
      window.setTimeout(() => {
        frame.remove();
        URL.revokeObjectURL(objectUrl);
      }, 60_000);
    };

    if (pdf) {
      frame.onload = () => {
        try {
          frame.contentWindow?.focus();
          frame.contentWindow?.print();
        } finally {
          cleanup();
        }
      };
      frame.src = objectUrl;
    } else {
      frame.srcdoc = `<!doctype html><html><head><title>Invoice</title><style>
        @page { margin: 10mm; }
        html, body { margin: 0; height: 100%; }
        body { display: flex; align-items: flex-start; justify-content: center; }
        img { max-width: 100%; max-height: 100vh; object-fit: contain; }
      </style></head><body><img id="doc" src="${objectUrl}" /></body></html>`;
      frame.onload = () => {
        const img = frame.contentDocument?.getElementById("doc") as HTMLImageElement | null;
        const run = () => {
          try {
            frame.contentWindow?.focus();
            frame.contentWindow?.print();
          } finally {
            cleanup();
          }
        };
        if (img && !img.complete) img.onload = run;
        else run();
      };
    }
    document.body.appendChild(frame);
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}
