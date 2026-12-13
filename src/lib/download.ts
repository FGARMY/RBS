export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Delay revoke so browsers (especially Brave/Safari/mobile) finish reading the blob
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function shareOrDownloadBlob(
  blob: Blob,
  filename: string,
  mimeType: string,
  preferShare: boolean
): Promise<"shared" | "downloaded" | "cancelled"> {
  if (preferShare && typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      const file = new File([blob], filename, { type: mimeType });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: filename });
        return "shared";
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return "cancelled";
      }
      // Gesture expired or unsupported on desktop browser — fall back to direct download
    }
  }

  downloadBlob(blob, filename);
  return "downloaded";
}
