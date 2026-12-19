"use client";

import { useEffect, useState } from "react";
import {
  type BuildingAdmin,
  setBuildingKeyInstructions,
} from "@/lib/adminApi";

// Entry directions and keypad code for agents. Shown to agents only on vacant units.
// Not logged anywhere; do not paste it into tickets or email.
export default function BuildingKeyInstructionsEditor({
  building,
  onSaved,
}: {
  building: BuildingAdmin | null;
  onSaved: (keyInstructions: string | null) => void;
}) {
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  useEffect(() => {
    setDraft(building?.key_instructions ?? "");
    setStatus("idle");
  }, [building?.id, building?.key_instructions]);

  if (!building) return null;

  const save = async () => {
    setStatus("saving");
    try {
      const value = draft.trim() || null;
      await setBuildingKeyInstructions(building.id, value);
      onSaved(value);
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  };

  return (
    <section className="mt-6 rounded-lg border border-slate-200 bg-white p-4" aria-labelledby="key-instructions-title">
      <h2 id="key-instructions-title" className="text-base font-semibold">
        Key instructions for agents · {building.name}
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Shown to rental agents only on vacant units in this building. Include the entry route and the keypad code.
      </p>
      <textarea
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          setStatus("idle");
        }}
        rows={6}
        maxLength={4000}
        className="mt-3 w-full rounded-md border border-slate-300 p-2 text-sm"
        placeholder="Walk in, pass the second vestibule door, ..."
      />
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={status === "saving"}
          className="rounded-md bg-slate-900 px-3 py-1.5 text-sm text-white disabled:opacity-50"
        >
          Save key instructions
        </button>
        {status === "saved" && <span className="text-sm text-green-700">Saved.</span>}
        {status === "error" && (
          <span className="text-sm text-red-700">Could not save. You may not have building settings access.</span>
        )}
      </div>
    </section>
  );
}
