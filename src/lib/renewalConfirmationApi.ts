/** Renewal confirmation API: raw JSON on success, envelope message on error. */

import { clearAdminToken, getAdminToken } from "./adminAuth";
import { AdminNetworkError, isAdminNetworkError } from "./adminFetchError";
import type {
  RenewalConfirmationPrep,
  RenewalDocusealState,
} from "./renewalConfirmationHelpers";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

function jsonHeaders(init?: RequestInit): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const token = getAdminToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (API_URL.includes("ngrok")) headers["ngrok-skip-browser-warning"] = "1";
  if (init?.headers) {
    Object.assign(headers, init.headers as Record<string, string>);
  }
  return headers;
}

function fileHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  const token = getAdminToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (API_URL.includes("ngrok")) headers["ngrok-skip-browser-warning"] = "1";
  return headers;
}

export function confirmationErrorMessage(
  body: unknown,
  fallback: string
): string {
  if (!body || typeof body !== "object") return fallback;
  const record = body as {
    message?: unknown;
    detail?: unknown;
    data?: unknown;
  };
  if (typeof record.message === "string" && record.message.trim()) {
    return record.message;
  }
  if (typeof record.detail === "string" && record.detail.trim()) {
    return record.detail;
  }
  return fallback;
}

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  const text = await res.text();
  if (text) {
    try {
      return confirmationErrorMessage(JSON.parse(text), fallback);
    } catch {
      if (text.trim()) return text;
    }
  }
  return fallback;
}

function redirectIfUnauthorized(status: number): void {
  if (status !== 401) return;
  clearAdminToken();
  if (typeof window !== "undefined" && !window.location.pathname.includes("/login")) {
    window.location.href = "/admin/login";
  }
}

async function confirmationFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: jsonHeaders(init),
    });
  } catch (error) {
    if (isAdminNetworkError(error)) throw new AdminNetworkError();
    throw error;
  }

  if (res.status === 401) {
    redirectIfUnauthorized(401);
    throw new Error("Session expired");
  }

  if (!res.ok) {
    throw new Error(await readErrorMessage(res, "Request failed"));
  }

  return (await res.json()) as T;
}

export function getRenewalConfirmation(renewalId: number) {
  return confirmationFetch<RenewalConfirmationPrep>(
    `/admin/renewals/${renewalId}/confirmation`
  );
}

export function sendRenewalConfirmation(renewalId: number) {
  return confirmationFetch<RenewalDocusealState>(
    `/admin/renewals/${renewalId}/confirmation/send`,
    { method: "POST", body: JSON.stringify({}) }
  );
}

export function remindRenewalConfirmation(
  renewalId: number,
  personId?: number
) {
  return confirmationFetch<RenewalDocusealState>(
    `/admin/renewals/${renewalId}/confirmation/remind`,
    {
      method: "POST",
      body: JSON.stringify(personId != null ? { person_id: personId } : {}),
    }
  );
}

export function cancelRenewalConfirmation(renewalId: number) {
  return confirmationFetch<RenewalDocusealState>(
    `/admin/renewals/${renewalId}/confirmation/cancel`,
    { method: "POST", body: JSON.stringify({}) }
  );
}

export async function openRenewalConfirmationPreview(
  renewalId: number
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(
      `${API_URL}/admin/renewals/${renewalId}/confirmation/preview.pdf`,
      { headers: fileHeaders() }
    );
  } catch (error) {
    if (isAdminNetworkError(error)) throw new AdminNetworkError();
    throw error;
  }

  if (res.status === 401) {
    redirectIfUnauthorized(401);
    throw new Error("Session expired");
  }

  if (!res.ok) {
    throw new Error(await readErrorMessage(res, "Preview failed"));
  }

  const buffer = await res.arrayBuffer();
  if (buffer.byteLength === 0) throw new Error("Empty file");
  const blob = new Blob([buffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener,noreferrer");
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
