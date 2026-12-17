"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";

const PDFJS_BASE = "/pdfjs";

type PdfCanvasPreviewProps = {
  data: ArrayBuffer;
  loadingLabel: string;
  onFailed: () => void;
};

export function PdfCanvasPreview({ data, loadingLabel, onFailed }: PdfCanvasPreviewProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const onFailedRef = useRef(onFailed);
  onFailedRef.current = onFailed;
  const [painting, setPainting] = useState(true);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    let pdf: PDFDocumentProxy | null = null;
    let loadingTask: PDFDocumentLoadingTask | null = null;

    const release = () => {
      const doc = pdf;
      pdf = null;
      void doc?.destroy().catch(() => undefined);
    };

    setPainting(true);
    host.replaceChildren();

    const run = async () => {
      const pdfjs = await import("pdfjs-dist");
      if (cancelled) return;
      pdfjs.GlobalWorkerOptions.workerSrc = `${PDFJS_BASE}/pdf.worker.min.mjs`;
      const task = pdfjs.getDocument({
        data: new Uint8Array(data.slice(0)),
        cMapUrl: `${PDFJS_BASE}/cmaps/`,
        cMapPacked: true,
        standardFontDataUrl: `${PDFJS_BASE}/standard_fonts/`,
        isEvalSupported: false,
      });
      loadingTask = task;
      pdf = await task.promise;
      const pdfDoc = pdf;
      if (cancelled || !pdfDoc) {
        release();
        return;
      }

      const width = Math.max(host.clientWidth, 280);
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

      for (let pageNumber = 1; pageNumber <= pdfDoc.numPages; pageNumber += 1) {
        if (cancelled) return;
        const page = await pdfDoc.getPage(pageNumber);
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({
          scale: (width / base.width) * pixelRatio,
        });
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas unsupported");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = "100%";
        canvas.style.height = "auto";
        canvas.className = "rounded bg-white shadow-sm";
        await page.render({ canvasContext: context, viewport }).promise;
        page.cleanup();
        if (cancelled) return;
        host.appendChild(canvas);
        if (pageNumber === 1) setPainting(false);
      }
      setPainting(false);
    };

    void run()
      .catch(() => {
        if (!cancelled) onFailedRef.current();
      })
      .finally(release);

    return () => {
      cancelled = true;
      loadingTask?.destroy();
      release();
    };
  }, [data]);

  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      {painting ? <p className="text-sm text-[var(--ml-steel)]">{loadingLabel}</p> : null}
      <div ref={hostRef} className="flex w-full min-w-0 flex-col gap-3" />
    </div>
  );
}
