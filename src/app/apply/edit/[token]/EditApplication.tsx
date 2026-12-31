"use client";

import { useCallback, useEffect, useState } from "react";
import ApplyForm, { type ApplyEditSeed } from "../../ApplyForm";
import LocaleToggle from "@/components/LocaleToggle";
import {
  ApiError,
  type ApplicationEditContext,
  fetchApplicationEdit,
  listMemberDocuments,
  reopenApplication,
} from "@/lib/api";
import { formatClientFetchError } from "@/lib/clientFetchError";
import { type MessageKey, t } from "@/lib/i18n";
import { useSyncedLocale } from "@/lib/useSyncedLocale";

const STATE_BODY: Record<ApplicationEditContext["state"], MessageKey> = {
  editable: "editApplicationIntro",
  in_progress: "editApplicationInProgress",
  processing: "editApplicationProcessing",
  closed: "editApplicationClosed",
};

export default function EditApplication({ token }: { token: string }) {
  const { locale, setLocale } = useSyncedLocale();
  const [context, setContext] = useState<ApplicationEditContext | null>(null);
  const [seed, setSeed] = useState<ApplyEditSeed | null>(null);
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setContext(await fetchApplicationEdit(token));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) setInvalid(true);
      else setError(err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const open = async () => {
    setOpening(true);
    setError(null);
    try {
      const session = await reopenApplication(token);
      const { id, primary_member_id: memberId, upload_token: uploadToken } = session.application;
      if (!memberId || !uploadToken) throw new Error(t(locale, "error"));
      const documents = await listMemberDocuments(id, memberId, uploadToken);
      setSeed({ session, documents });
    } catch (err) {
      // 409: staff opened it, or checks restarted, since this page loaded.
      if (err instanceof ApiError && err.status === 409) await load();
      else setError(err);
    } finally {
      setOpening(false);
    }
  };

  if (seed) return <ApplyForm edit={seed} />;

  const canOpen = context?.state === "editable" || context?.state === "in_progress";

  return (
    <main className="mx-auto min-h-screen max-w-lg px-4 py-10">
      <div className="mb-6 flex items-start justify-between gap-4">
        <h1 className="text-xl font-semibold text-[#1c1917]">
          {t(locale, "editApplicationTitle")}
        </h1>
        <LocaleToggle locale={locale} onChange={setLocale} />
      </div>
      <section className="rounded border border-[#e7e0d5] bg-[#fffef9] px-5 py-6 text-sm leading-relaxed text-[#57534e]">
        {loading ? <p>{t(locale, "loading")}</p> : null}
        {!loading && invalid ? <p>{t(locale, "editApplicationInvalid")}</p> : null}
        {!loading && context ? (
          <>
            <p className="font-medium text-[#292524]">
              {context.building_name} · {context.unit_number}
            </p>
            <p className="mt-1">
              {t(locale, "applicationId")}: #{context.application_id}
            </p>
            <p className="mt-4">{t(locale, STATE_BODY[context.state])}</p>
          </>
        ) : null}
        {error ? (
          <p className="mt-4 text-[#b91c1c]" role="alert">
            {formatClientFetchError(error, locale, t(locale, "error"))}
          </p>
        ) : null}
        {!loading && canOpen ? (
          <button
            type="button"
            disabled={opening}
            onClick={() => void open()}
            className="mt-5 w-full rounded bg-[#3d5a45] py-3 font-medium text-[#f4f1ec] transition hover:bg-[#334d3a] disabled:opacity-60"
          >
            {t(locale, opening ? "loading" : "editApplicationButton")}
          </button>
        ) : null}
        {!loading && (context?.state === "processing" || (error && !context)) ? (
          <button
            type="button"
            onClick={() => void load()}
            className="mt-5 w-full rounded border border-[#e7e0d5] py-3 font-medium text-[#292524] transition hover:bg-[#faf8f4]"
          >
            {t(locale, "editApplicationCheckAgain")}
          </button>
        ) : null}
      </section>
    </main>
  );
}
