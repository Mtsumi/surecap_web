import { describe, expect, it } from "vitest";
import {
  formatSoquijFailure,
  formatSoquijScreeningPreview,
  formatTalFailure,
  formatTalScreeningPreview,
  SOQUIJ_SEARCH_URL,
  soquijManualSearchQuery,
  soquijOffersManualSearch,
} from "./jobMessageFormat";

describe("formatTalFailure", () => {
  it("maps not_in_canada without em dashes", () => {
    const copy = formatTalFailure(
      {
        error_code: "not_in_canada",
        stage_label: "Outside Canada",
        summary: "Skipped: address not in Canada.",
      },
      "en"
    );
    expect(copy?.title).toBe("Outside Canada");
    expect(copy?.detail).toMatch(/Quebec/);
    expect(copy?.title).not.toMatch(/—/);
    expect(copy?.detail).not.toMatch(/—/);
  });

  it("localizes FR search_failed", () => {
    const copy = formatTalFailure({ error_code: "search_failed" }, "fr");
    expect(copy?.title).toMatch(/TAL/);
    expect(copy?.detail).toMatch(/relancez/i);
  });
});

describe("formatSoquijFailure", () => {
  it("maps portal_error", () => {
    const copy = formatSoquijFailure({ error_code: "portal_error" }, "en");
    expect(copy?.title).toBe("SOQUIJ portal error");
    expect(copy?.detail.toLowerCase()).toMatch(/re-run/);
    expect(copy?.detail).not.toMatch(/—/);
  });

  it("maps no_family_name in FR", () => {
    const copy = formatSoquijFailure({ error_code: "no_family_name" }, "fr");
    expect(copy?.title).toMatch(/famille/i);
  });

  it("maps usage_policy_block without urging immediate re-run", () => {
    const copy = formatSoquijFailure({ error_code: "usage_policy_block" }, "en");
    expect(copy?.title).toMatch(/usage policy/i);
    expect(copy?.detail.toLowerCase()).toMatch(/do not re-run right away/);
    expect(copy?.detail).not.toMatch(/—/);
  });

  it("appends manual search query for usage_policy_block", () => {
    const copy = formatSoquijFailure(
      {
        status: "failed",
        error_code: "usage_policy_block",
        query: "Jean Tremblay",
      },
      "en"
    );
    expect(copy?.detail).toMatch(/Jean Tremblay/);
    expect(copy?.detail.toLowerCase()).toMatch(/manual search/);
  });

  it("maps captcha_error", () => {
    const copy = formatSoquijFailure({ error_code: "captcha_error" }, "en");
    expect(copy?.title).toMatch(/captcha/i);
    expect(copy?.detail).toMatch(/CAPTCHA_API_KEY/);
  });
});

describe("soquij manual search helpers", () => {
  it("exposes the public SOQUIJ home URL", () => {
    expect(SOQUIJ_SEARCH_URL).toMatch(/^https:\/\/citoyens\.soquij\.qc\.ca\/?$/);
  });

  it("reads query for paste into SOQUIJ", () => {
    expect(soquijManualSearchQuery({ query: "  Ada Lovelace  " })).toBe(
      "Ada Lovelace"
    );
    expect(
      soquijManualSearchQuery({ queries: ["Ada Lovelace", "A Lovelace"] })
    ).toBe("Ada Lovelace");
  });

  it("skips manual offer when family name is missing", () => {
    expect(
      soquijOffersManualSearch({
        status: "skipped",
        error_code: "no_family_name",
      })
    ).toBe(false);
    expect(
      soquijOffersManualSearch({
        status: "failed",
        error_code: "usage_policy_block",
        query: "x",
      })
    ).toBe(true);
  });
});

describe("formatTalScreeningPreview", () => {
  it("uses failure copy when there are no searches", () => {
    const preview = formatTalScreeningPreview(
      {
        error_code: "not_configured",
        stage_label: "TAL not configured",
        summary: "Skipped: TAL not configured.",
        searches: [],
      },
      "en"
    );
    expect(preview).toMatch(/not configured/i);
    expect(preview).not.toMatch(/—/);
  });

  it("keeps address counts when searches exist", () => {
    const preview = formatTalScreeningPreview(
      {
        error_code: "search_failed",
        searches: [{ status: "completed", dossier_count: 0, name_match_count: 0 }],
      },
      "en"
    );
    expect(preview).toMatch(/1 address/);
  });
});

describe("formatSoquijScreeningPreview", () => {
  it("uses failure copy for skipped", () => {
    const preview = formatSoquijScreeningPreview(
      {
        status: "skipped",
        error_code: "no_family_name",
        decision_count: 0,
      },
      "en"
    );
    expect(preview).toMatch(/family name/i);
  });
});
