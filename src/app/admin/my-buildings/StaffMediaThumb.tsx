"use client";

import { useEffect, useState } from "react";
import { fetchStaffMediaBlob, type StaffMedia } from "@/lib/staffBuildings";

export default function StaffMediaThumb({
  item,
  playLabel,
}: {
  item: StaffMedia;
  playLabel: string;
}) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    const path = item.kind === "video" ? item.url : item.thumb_url || item.url;
    void fetchStaffMediaBlob(path)
      .then((url) => {
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setSrc(url);
      })
      .catch(() => {
        if (!cancelled) setSrc(null);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [item.kind, item.thumb_url, item.url]);

  if (item.kind === "video") {
    return src ? (
      <video className="h-36 w-full rounded-lg bg-black object-cover" src={src} controls />
    ) : (
      <div className="flex h-36 items-center justify-center rounded-lg bg-[var(--ml-paper)] text-sm font-semibold text-[var(--ml-steel)]">
        {playLabel}
      </div>
    );
  }

  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={item.filename}
      className="h-36 w-full rounded-lg object-cover bg-[var(--ml-paper)]"
    />
  ) : (
    <div className="h-36 rounded-lg bg-[var(--ml-paper)]" />
  );
}
