import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("./adminAuth", () => ({ clearAdminToken: vi.fn(), getAdminToken: () => "test" }));
import { openRenewalConfirmationPreview } from "./renewalConfirmationApi";
import { openRenewalFileInline } from "./renewalPilotApi";
import {
  confirmationFileLabel,
  splitConfirmationFiles,
  type RenewalConfirmationFile,
  type RenewalConfirmationPrep,
} from "./renewalConfirmationHelpers";

let tab: {
  closed: boolean;
  opener: unknown;
  close: ReturnType<typeof vi.fn>;
  location: { replace: ReturnType<typeof vi.fn> };
  document: {
    title: string;
    body: { textContent: string; style: Record<string, string> };
  };
};
let open: ReturnType<typeof vi.fn>;
let assign: ReturnType<typeof vi.fn>;
let revoke: (url: string) => void;

beforeEach(() => {
  vi.useFakeTimers();
  tab = {
    closed: false,
    opener: {},
    close: vi.fn(),
    location: { replace: vi.fn() },
    document: { title: "", body: { textContent: "", style: {} } },
  };
  open = vi.fn(() => tab);
  assign = vi.fn();
  revoke = vi.fn();
  vi.stubGlobal("window", {
    open,
    location: { assign, pathname: "/admin/renewals" },
    setTimeout: globalThis.setTimeout,
  });
  vi.stubGlobal("localStorage", {
    getItem: vi.fn(() => null),
    removeItem: vi.fn(),
    setItem: vi.fn(),
  });
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:renewal-file");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation((url) => { revoke(url); });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const viewers = [
  ["signed file", () => openRenewalFileInline(1, 2), "image/jpeg"],
  ["form preview", () => openRenewalConfirmationPreview(1), "application/pdf"],
] as const;

describe.each(viewers)("%s viewer", (_name, view, type) => {
  function pendingFetch() {
    let resolve!: (response: Response) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((done) => {
            resolve = done;
          })
      )
    );
    return (response: Response) => resolve(response);
  }

  it("opens the tab before the file request finishes", async () => {
    const finish = pendingFetch();
    const result = view();
    expect(open).toHaveBeenCalledExactlyOnceWith("", "_blank");
    expect(tab.opener).toBeNull();
    expect(tab.location.replace).not.toHaveBeenCalled();

    finish(new Response("file", { headers: { "content-type": type } }));
    await result;

    expect(open).toHaveBeenCalledTimes(1);
    expect(tab.location.replace).toHaveBeenCalledWith("blob:renewal-file");
    expect(assign).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(revoke).toHaveBeenCalledWith("blob:renewal-file");
  });

  it("opens the file in the same tab when popups are blocked", async () => {
    open.mockReturnValue(null);
    const finish = pendingFetch();
    const result = view();
    finish(new Response("file", { headers: { "content-type": type } }));
    await result;
    expect(assign).toHaveBeenCalledWith("blob:renewal-file");
  });

  it("closes the empty tab and reports a failed request", async () => {
    const finish = pendingFetch();
    const result = view();
    const failure = expect(result).rejects.toThrow("File unavailable");
    finish(
      new Response(JSON.stringify({ detail: "File unavailable" }), {
        status: 404,
      })
    );
    await failure;
    expect(tab.close).toHaveBeenCalledTimes(1);
    expect(assign).not.toHaveBeenCalled();
  });

  it("does not navigate the current page if the user closed the new tab", async () => {
    const finish = pendingFetch();
    const result = view();
    tab.closed = true;
    finish(new Response("file", { headers: { "content-type": type } }));
    await result;
    expect(assign).not.toHaveBeenCalled();
    expect(tab.location.replace).not.toHaveBeenCalled();
  });
});

function file(id: number, uploaded_at: string | null = "2026-12-29T14:43:00Z"): RenewalConfirmationFile {
  return {
    id,
    original_filename: "19F564C7-A9A5-466C-B94C-6D28FB255E3D.jpg",
    content_type: "image/jpeg",
    byte_size: 100,
    uploaded_at,
  };
}

function prep(files: RenewalConfirmationFile[]): RenewalConfirmationPrep {
  return {
    renewal_id: 1,
    confirmation_status: "signed",
    template_path: null,
    signers: [],
    signer_count: 0,
    files,
    docuseal: null,
    signed_via: "upload",
  };
}

describe("confirmation files", () => {
  it("shows the latest file first and keeps earlier files regardless of API order", () => {
    const input = [file(3), file(1), file(2)];
    const result = splitConfirmationFiles(prep(input));
    expect(result.current?.id).toBe(3);
    expect(result.previous.map((row) => row.id)).toEqual([2, 1]);
    expect(input.map((row) => row.id)).toEqual([3, 1, 2]);
    expect(splitConfirmationFiles(prep([]))).toEqual({ current: null, previous: [] });
  });

  it("uses the Toronto upload date and falls back to the filename", () => {
    expect(confirmationFileLabel(file(1), "en")).toBe("Signed copy · Dec 29, 2026");
    expect(confirmationFileLabel(file(1, "2026-12-30T02:00:00Z"), "en")).toBe(
      "Signed copy · Dec 29, 2026"
    );
    expect(confirmationFileLabel(file(1, null), "en")).toBe(
      "19F564C7-A9A5-466C-B94C-6D28FB255E3D.jpg"
    );
  });
});
