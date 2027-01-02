import { describe, expect, it } from "vitest";
import { parkingRent, pt } from "./parkingText";

describe("parking text", () => {
  it("fills in values", () => {
    expect(pt("en", "activeTitle", { spot: "5" })).toBe("Your spot is P5");
    expect(pt("fr", "sentBody", { email: "a@b.ca" })).toContain("a@b.ca");
  });

  it("tells renters to sign the lease from the DocuSeal email", () => {
    expect(pt("fr", "sentBody", { email: "a@b.ca" })).toBe(
      "Nous avons envoyé votre bail à a@b.ca. Vous recevrez aussi un courriel DocuSeal pour le signer. Votre place est réservée lorsque le premier paiement est reçu."
    );
    expect(pt("en", "sentBody", { email: "a@b.ca" })).toBe(
      "We sent your lease to a@b.ca. You will also get a DocuSeal email to sign it. Your spot is reserved once your first payment is received."
    );
    expect(pt("fr", "docusealBody")).toBe(
      "Vérifiez vos courriels : vous avez reçu un lien DocuSeal pour signer votre bail. Chaque locataire reçoit son propre lien."
    );
    expect(pt("en", "docusealBody")).toBe(
      "Check your email: you received a DocuSeal link to sign your lease. Each renter gets their own link."
    );
  });

  it("uses Contact us on the public parking ad", () => {
    expect(pt("en", "contactUs")).toBe("Contact us");
    expect(pt("fr", "contactUs")).toBe("Contactez-nous");
  });

  it("charges the yearly price only for a full year", () => {
    const lot = { rent_full_year: 125, rent_short_term: 150 };
    expect(parkingRent(lot, 12)).toBe(125);
    expect(parkingRent(lot, 11)).toBe(150);
  });
});
