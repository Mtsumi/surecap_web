import { describe, expect, it } from "vitest";
import { isVideoAttachment } from "./ticketMedia";

describe("isVideoAttachment", () => {
  it("detects video content types", () => {
    expect(
      isVideoAttachment({ content_type: "video/mp4", original_filename: "clip.bin" })
    ).toBe(true);
  });

  it("detects video filenames when type is missing", () => {
    expect(
      isVideoAttachment({
        content_type: "application/octet-stream",
        original_filename: "irene.mov",
      })
    ).toBe(true);
  });

  it("leaves photos as photos", () => {
    expect(
      isVideoAttachment({ content_type: "image/jpeg", original_filename: "kitchen.jpg" })
    ).toBe(false);
  });
});
