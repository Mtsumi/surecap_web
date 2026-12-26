"use client";

import { useEffect, useRef, useState } from "react";
import { adminUi } from "@/lib/adminUi";
import {
  fetchRenewalFileBlob,
  openRenewalFileInline,
} from "@/lib/renewalPilotApi";
import { formatActivityDateTime } from "@/lib/renewalPilotHelpers";
import type { RenewalActivityFile } from "@/lib/renewalPilotHelpers";

export function RenewalFileThumb({
  renewalId,
  file,
  onError,
}: {
  renewalId: number;
  file: RenewalActivityFile;
  onError: (message: string) => void;
}) {
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const uploaded = formatActivityDateTime(file.uploaded_at, "en");

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    const load = async () => {
      setLoading(true);
      try {
        const blob = await fetchRenewalFileBlob(renewalId, file.id, "inline");
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setThumbUrl(objectUrl);
      } catch (e) {
        if (!cancelled) {
          setThumbUrl(null);
          onErrorRef.current(
            e instanceof Error ? e.message : "Unable to load photo"
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file.id, renewalId]);

  const onView = () => {
    openRenewalFileInline(renewalId, file.id).catch((e) =>
      onError(e instanceof Error ? e.message : "Unable to open photo")
    );
  };

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={loading || !thumbUrl}
        onClick={() => void onView()}
        className="group relative aspect-square w-full overflow-hidden rounded-lg border border-[var(--ml-line)] bg-[var(--ml-paper)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ml-brick)]"
        aria-label={`View ${file.original_filename}`}
      >
        {loading ? (
          <span className="absolute inset-0 flex items-center justify-center text-xs text-[var(--ml-steel)]">
            …
          </span>
        ) : thumbUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={thumbUrl}
            alt=""
            className="h-full w-full object-cover transition group-hover:opacity-90"
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center px-2 text-center text-xs text-[var(--ml-steel)]">
            {file.original_filename}
          </span>
        )}
      </button>
      <p
        className="truncate text-xs text-[var(--ml-steel)]"
        title={file.original_filename}
      >
        {file.original_filename}
      </p>
      <p className="text-xs text-[var(--ml-steel)]">
        {uploaded ?? "—"}
        {file.uploaded_by_name ? ` · ${file.uploaded_by_name}` : ""}
      </p>
      <button type="button" className={`${adminUi.link} text-xs`} onClick={() => void onView()}>
        View
      </button>
    </div>
  );
}
