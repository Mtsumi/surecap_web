import { describe, expect, it } from "vitest";
import {
  confirmationAwaitingSignatures,
  confirmationCanCancel,
  confirmationLastSendCancelled,
  confirmationCanRemind,
  confirmationCanSend,
  confirmationMissingEmails,
  confirmationSendBlocked,
  confirmationSignedProgress,
  confirmationSignedByUpload,
  confirmationHasPreviousUploadSend,
  confirmationSignerChipLabel,
  confirmationTenants,
  type RenewalConfirmationPrep,
} from "./renewalConfirmationHelpers";
import { confirmationErrorMessage } from "./renewalConfirmationApi";

const prep = (
  over: Partial<RenewalConfirmationPrep> = {}
): RenewalConfirmationPrep => ({
  renewal_id: 218,
  confirmation_status: "pending",
  template_path: null,
  signers: [
    {
      id: 11,
      name: "Alex Martin",
      role: "tenant",
      email: "alex.martin@example.com",
      phone: null,
    },
    {
      id: 12,
      name: "Sam Martin",
      role: "tenant",
      email: null,
      phone: null,
    },
    {
      id: 13,
      name: "Casey Roy",
      role: "guarantor",
      email: "casey.roy@example.com",
      phone: null,
    },
  ],
  signer_count: 3,
  files: [],
  docuseal: {
    available: true,
    submission_id: null,
    status: null,
    signed_count: 0,
    signer_count: 2,
    signers: [],
    missing_emails: ["Sam Martin"],
    template_available: true,
    sent_at: null,
    completed_at: null,
  },
  ...over,
});

describe("renewal confirmation helpers", () => {
  it("lists tenants only and skips the guarantor", () => {
    expect(confirmationTenants(prep()).map((row) => row.name)).toEqual([
      "Alex Martin",
      "Sam Martin",
    ]);
  });

  it("uses DocuSeal signer rows after a send", () => {
    const sent = prep({
      confirmation_status: "sent",
      docuseal: {
        available: true,
        submission_id: 44,
        status: "sent",
        signed_count: 1,
        signer_count: 2,
        signers: [
          {
            person_id: 11,
            name: "Alex Martin",
            email: "alex.martin@example.com",
            status: "signed",
            signed_at: "2026-12-21T18:00:00+00:00",
            last_reminded_at: null,
          },
          {
            person_id: 12,
            name: "Sam Martin",
            email: "sam.martin@example.com",
            status: "opened",
            signed_at: null,
            last_reminded_at: null,
          },
        ],
        missing_emails: [],
        template_available: true,
        sent_at: "2026-12-21T17:00:00+00:00",
        completed_at: null,
      },
    });
    expect(confirmationSignedProgress(sent)).toEqual({ signed: 1, total: 2 });
    expect(confirmationCanSend(sent)).toBe(false);
    expect(confirmationCanRemind(sent)).toBe(true);
    expect(confirmationCanCancel(sent)).toBe(true);
    const signedUpload = {
      ...sent,
      confirmation_status: "signed",
    };
    expect(confirmationCanRemind(signedUpload)).toBe(false);
    expect(confirmationCanCancel(signedUpload)).toBe(false);
  });

  it("blocks send when a tenant has no email", () => {
    expect(confirmationMissingEmails(prep())).toEqual(["Sam Martin"]);
    expect(confirmationSendBlocked(prep())).toBe(true);
    expect(confirmationCanSend(prep())).toBe(true);
  });

  it("maps signer chips to the drawer labels", () => {
    expect(confirmationSignerChipLabel("sent", null)).toBe("Not signed");
    expect(confirmationSignerChipLabel("opened", null)).toBe("Opened");
    expect(confirmationSignerChipLabel("declined", null)).toBe("Declined");
    expect(
      confirmationSignerChipLabel("signed", "2026-12-21T18:00:00+00:00")
    ).toMatch(/^Signed · /);
  });

  it("falls back to lease tenants after a cancelled submission", () => {
    const cancelled = prep({
      confirmation_status: "pending",
      docuseal: {
        available: true,
        submission_id: 44,
        status: "cancelled",
        signed_count: 1,
        signer_count: 2,
        signers: [
          {
            person_id: 11,
            name: "Alex Martin",
            email: "alex.martin@example.com",
            status: "signed",
            signed_at: "2026-12-21T18:00:00+00:00",
            last_reminded_at: null,
          },
        ],
        missing_emails: ["Sam Martin"],
        template_available: true,
        sent_at: "2026-12-21T17:00:00+00:00",
        completed_at: null,
      },
    });
    expect(confirmationTenants(cancelled).map((row) => row.status)).toEqual([
      "sent",
      "sent",
    ]);
    expect(confirmationSignedProgress(cancelled)).toEqual({ signed: 0, total: 2 });
    expect(confirmationCanSend(cancelled)).toBe(true);
    expect(confirmationCanCancel(cancelled)).toBe(false);
  });

  it("reads envelope error messages from confirmation routes", () => {
    expect(
      confirmationErrorMessage(
        { status: "error", message: "Super admin required", data: null },
        "Request failed"
      )
    ).toBe("Super admin required");
  });
});

describe("renewal confirmation refresh and cancellation", () => {
  const base = prep().docuseal!;

  it("polls only while a sent confirmation is waiting for signatures", () => {
    const waiting = prep({
      confirmation_status: "sent",
      docuseal: { ...base, status: "sent", signed_count: 1 },
    });
    expect(confirmationAwaitingSignatures(waiting)).toBe(true);
    expect(confirmationAwaitingSignatures(prep())).toBe(false);
    expect(confirmationAwaitingSignatures(null)).toBe(false);
    expect(
      confirmationAwaitingSignatures({
        ...waiting,
        confirmation_status: "signed",
        docuseal: { ...base, status: "completed" },
      })
    ).toBe(false);
    expect(
      confirmationAwaitingSignatures(
        prep({ docuseal: { ...base, status: "cancelled" } })
      )
    ).toBe(false);
  });

  it("recognizes a cancelled last send unless a signed form was uploaded", () => {
    const cancelled = prep({ docuseal: { ...base, status: "cancelled" } });
    expect(confirmationLastSendCancelled(cancelled)).toBe(true);
    expect(
      confirmationLastSendCancelled({ ...cancelled, confirmation_status: "signed" })
    ).toBe(false);
    expect(
      confirmationLastSendCancelled(
        prep({ confirmation_status: "sent", docuseal: { ...base, status: "sent" } })
      )
    ).toBe(false);
  });
});

describe("confirmation signed by an uploaded copy", () => {
  for (const status of ["cancelled", "sent"]) {
    it(`shows every tenant as signed with a ${status} DocuSeal submission`, () => {
      const base = prep();
      const uploaded: RenewalConfirmationPrep = {
        ...base,
        confirmation_status: "signed",
        signed_via: "upload",
        docuseal: {
          ...base.docuseal!,
          status,
          signed_via: "upload",
          signed_count: 0,
          signers: [
            {
              person_id: 11,
              name: "Alex Martin",
              email: "alex.martin@example.com",
              status: "sent",
              signed_at: null,
              last_reminded_at: null,
            },
          ],
        },
      };
      expect(confirmationSignedByUpload(uploaded)).toBe(true);
      expect(confirmationTenants(uploaded).map((row) => [row.name, row.status])).toEqual([
        ["Alex Martin", "signed"],
        ["Sam Martin", "signed"],
      ]);
      expect(confirmationSignedProgress(uploaded)).toEqual({ signed: 2, total: 2 });
      expect(confirmationLastSendCancelled(uploaded)).toBe(false);
      expect(confirmationCanSend(uploaded)).toBe(false);
      expect(confirmationCanRemind(uploaded)).toBe(false);
      expect(confirmationCanCancel(uploaded)).toBe(false);
      expect(confirmationAwaitingSignatures(uploaded)).toBe(false);
      expect(confirmationHasPreviousUploadSend(uploaded)).toBe(status === "sent");
    });
  }
});
