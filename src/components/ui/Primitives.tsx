"use client";

import { useEffect, useRef, useState } from "react";
import {
  X,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  Smartphone,
  FileText,
  Printer,
} from "lucide-react";

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800 ${className}`}
    />
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Delete",
  destructive = true,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xl space-y-4">
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {title}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {description}
          </p>
        </div>
        <div className="flex gap-2 justify-end">
          <button
            onClick={onCancel}
            className="min-h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className={`min-h-11 px-4 rounded-xl text-sm font-medium text-white ${
              destructive
                ? "bg-red-600 hover:bg-red-700"
                : "bg-indigo-600 hover:bg-indigo-700"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function BottomSheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-xl max-h-[88vh] flex flex-col rounded-t-2xl md:rounded-2xl bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-800 shadow-2xl pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="font-semibold text-base text-slate-900 dark:text-slate-100 truncate pr-2">
            {title}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="min-h-11 min-w-11 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

/**
 * Clean, responsive resume preview supporting:
 * - Auto-height measurement (no clipped multi-page resumes)
 * - Paper View (exact A4 sheet centered on a desk surface with Fit / Zoom +/-)
 * - Mobile Reader View (reflowed full-width text for comfortable reading on phones)
 * - Fullscreen viewer & 1-click browser Print/Save PDF (works everywhere, including Vercel)
 */
export function ScaledResumePreview({
  html,
  title = "Resume Preview",
}: {
  html: string;
  title?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [fitScale, setFitScale] = useState(1);
  const [zoomMultiplier, setZoomMultiplier] = useState(1);
  const [docHeight, setDocHeight] = useState(1123);
  const [fullscreen, setFullscreen] = useState(false);
  const [viewMode, setViewMode] = useState<"paper" | "reader">("paper");

  const A4_WIDTH = 794;

  // Default to Reader mode on small phone screens (< 520px) for comfortable viewing
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 520) {
      setViewMode("reader");
    }
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const innerWidth = Math.max(240, el.clientWidth - 24);
      setFitScale(Math.min(1, innerWidth / A4_WIDTH));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fullscreen, viewMode]);

  function measureHeight() {
    try {
      const doc = iframeRef.current?.contentDocument;
      if (!doc) return;
      const h = Math.max(
        doc.body?.scrollHeight || 0,
        doc.documentElement?.scrollHeight || 0,
        600
      );
      setDocHeight(h + 24);
    } catch {
      setDocHeight(1123);
    }
  }

  function handlePrint() {
    try {
      iframeRef.current?.contentWindow?.focus();
      iframeRef.current?.contentWindow?.print();
    } catch {
      const win = window.open("", "_blank");
      if (win) {
        win.document.write(html);
        win.document.close();
        win.print();
      }
    }
  }

  const effectiveScale = viewMode === "paper" ? fitScale * zoomMultiplier : 1;
  const scaledWidth = Math.round(A4_WIDTH * effectiveScale);
  const scaledHeight = Math.round(docHeight * effectiveScale);

  const previewBody = (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 overflow-hidden shadow-xs">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-white dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
        <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-900 p-0.5">
          <button
            type="button"
            onClick={() => {
              setViewMode("paper");
              setZoomMultiplier(1);
            }}
            className={`min-h-9 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              viewMode === "paper"
                ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <FileText className="w-3.5 h-3.5" /> Paper
          </button>
          <button
            type="button"
            onClick={() => setViewMode("reader")}
            className={`min-h-9 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              viewMode === "reader"
                ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" /> Reader
          </button>
        </div>

        <div className="flex items-center gap-1">
          {viewMode === "paper" && (
            <>
              <button
                type="button"
                onClick={() => setZoomMultiplier((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}
                aria-label="Zoom out"
                className="min-h-9 min-w-9 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoomMultiplier(1)}
                className="min-h-9 px-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {Math.round(effectiveScale * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoomMultiplier((z) => Math.min(2, +(z + 0.15).toFixed(2)))}
                aria-label="Zoom in"
                className="min-h-9 min-w-9 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handlePrint}
            title="Print or Save as PDF"
            className="min-h-9 px-2.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1"
          >
            <Printer className="w-4 h-4" />
            <span className="hidden sm:inline">Print</span>
          </button>
          <button
            type="button"
            onClick={() => setFullscreen((f) => !f)}
            aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen preview"}
            className="min-h-9 min-w-9 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
          >
            {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Scrollable Document Surface */}
      <div
        ref={containerRef}
        className={`w-full overflow-auto p-3 sm:p-5 flex justify-center ${
          fullscreen ? "max-h-[calc(100vh-80px)]" : "max-h-[75vh]"
        }`}
      >
        {viewMode === "reader" ? (
          <div className="w-full max-w-[794px] bg-white rounded-xl shadow-md overflow-hidden">
            <iframe
              ref={iframeRef}
              title={title}
              srcDoc={html}
              onLoad={measureHeight}
              style={{ width: "100%", height: docHeight }}
              className="border-0 bg-white block"
            />
          </div>
        ) : (
          <div
            className="bg-white rounded-lg shadow-lg overflow-hidden shrink-0"
            style={{ width: scaledWidth, height: scaledHeight }}
          >
            <iframe
              ref={iframeRef}
              title={title}
              srcDoc={html}
              onLoad={measureHeight}
              style={{
                width: A4_WIDTH,
                height: docHeight,
                transform: `scale(${effectiveScale})`,
                transformOrigin: "top left",
              }}
              className="border-0 bg-white block"
            />
          </div>
        )}
      </div>
    </div>
  );

  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-black/85 p-2 sm:p-5 backdrop-blur-xs flex items-start justify-center">
        <div className="w-full max-w-5xl">{previewBody}</div>
      </div>
    );
  }

  return previewBody;
}
