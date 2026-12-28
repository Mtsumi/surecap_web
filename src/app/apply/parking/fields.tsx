"use client";

import type { InputHTMLAttributes, ReactNode } from "react";
import type { ParkingVehicle } from "@/lib/api";
import type { Locale } from "@/lib/i18n";
import { pt, type ParkingTextKey } from "@/lib/parkingText";

export const inputClass =
  "mt-1 block min-h-11 w-full rounded border border-[#d6d3d1] bg-white px-3 py-2 text-base text-[#292524]";
export const primaryButton =
  "min-h-12 w-full rounded-lg bg-[#3d5a45] px-4 py-3 text-base font-semibold text-white transition hover:bg-[#324a39] disabled:opacity-60";

export function Field({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm font-medium text-[#44403c]">
      {label}
      <input {...input} className={inputClass} />
      {hint ? <span className="mt-1 block font-normal text-[#78716c]">{hint}</span> : null}
    </label>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 space-y-4 first:mt-0">
      <h2 className="text-lg font-semibold text-[#292524]">{title}</h2>
      {children}
    </section>
  );
}

export type VehicleForm = Record<keyof ParkingVehicle, string>;

export const EMPTY_VEHICLE: VehicleForm = {
  vehicle_make: "",
  vehicle_model: "",
  vehicle_year: "",
  vehicle_color: "",
  licence_plate: "",
};

const VEHICLE_LABELS: [keyof ParkingVehicle, ParkingTextKey][] = [
  ["vehicle_year", "year"],
  ["vehicle_make", "make"],
  ["vehicle_model", "model"],
  ["vehicle_color", "color"],
  ["licence_plate", "plate"],
];

export function toVehicle(form: VehicleForm): ParkingVehicle {
  return { ...form, vehicle_year: Number(form.vehicle_year) };
}

export function VehicleFields({
  locale,
  value,
  onChange,
}: {
  locale: Locale;
  value: VehicleForm;
  onChange: (next: VehicleForm) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {VEHICLE_LABELS.map(([key, label]) => (
        <Field
          key={key}
          label={pt(locale, label)}
          required
          value={value[key]}
          onChange={(e) => onChange({ ...value, [key]: e.target.value })}
          {...(key === "vehicle_year"
            ? { type: "number", min: 1950, max: 2100, inputMode: "numeric" as const }
            : { maxLength: key === "licence_plate" ? 20 : 40 })}
        />
      ))}
    </div>
  );
}
