"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchParking, type ParkingLot } from "@/lib/api";
import type { Locale } from "@/lib/i18n";
import { listingPhotoUrl } from "@/lib/listingDisplay";
import { parkingMoney, pt } from "@/lib/parkingText";

type Props = {
  locale: Locale;
  /** Only lots of these buildings. Leave out to show every lot. */
  buildingNames?: readonly string[];
};

/** Parking with a free spot. Shows nothing when every lot is full. */
export default function ParkingCards({ locale, buildingNames }: Props) {
  const [lots, setLots] = useState<ParkingLot[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetchParking()
      .then((data) => {
        if (!cancelled) setLots(data);
      })
      .catch(() => {
        // Parking is an extra: a failure must not hide the apartments.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const visible = buildingNames
    ? lots.filter((lot) => buildingNames.includes(lot.building_name))
    : lots;
  if (visible.length === 0) return null;

  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
      {visible.map((lot) => (
        <li
          key={lot.id}
          className="overflow-hidden rounded-2xl border border-[#e7e0d5] bg-[#fffef9]"
        >
          {lot.photos.length > 0 ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={listingPhotoUrl(lot.photos[0])}
              alt={`${pt(locale, "parking")}, ${lot.name}`}
              className="aspect-[4/3] w-full object-cover"
            />
          ) : (
            <div className="flex aspect-[4/3] items-center justify-center bg-[#f4f1ec] text-sm text-[#78716c]">
              {pt(locale, "noPhoto")}
            </div>
          )}
          <div className="space-y-3 px-4 py-4">
            <div>
              <h2 className="text-base font-semibold text-[#292524]">
                {pt(locale, "parking")} · {lot.name}
              </h2>
              <p className="mt-1 text-sm text-[#78716c]">
                {lot.available_spots === 1
                  ? pt(locale, "oneSpotLeft")
                  : `${lot.available_spots} ${pt(locale, "spotsLeft")}`}
              </p>
            </div>
            <p className="text-sm leading-relaxed text-[#44403c]">
              {parkingMoney(lot.rent_full_year, locale)} {pt(locale, "perMonth")},{" "}
              {pt(locale, "fullYear")}
              <br />
              {parkingMoney(lot.rent_short_term, locale)} {pt(locale, "perMonth")},{" "}
              {pt(locale, "shorter")}
            </p>
            <Link
              href={`/apply/parking?lot=${lot.id}`}
              className="flex min-h-11 items-center justify-center rounded-lg bg-[#3d5a45] px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-[#324a39]"
            >
              {pt(locale, "apply")}
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}
