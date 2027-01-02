import type { LeavingFollowupAnswer } from "./renewalPilotApi";

export const LEAVING_FOLLOWUP_OPTIONS = [
  { answer: "might_stay", labelKey: "leavingFollowupMightStay" },
  { answer: "wants_to_stay", labelKey: "leavingFollowupWantsToStay" },
  { answer: "offer_refused", labelKey: "leavingFollowupOfferRefused" },
] as const satisfies readonly {
  answer: LeavingFollowupAnswer;
  labelKey: string;
}[];

/** Text key for a saved answer, or null when there is none yet. */
export function leavingAnswerLabelKey(answer: LeavingFollowupAnswer | null) {
  return (
    LEAVING_FOLLOWUP_OPTIONS.find((option) => option.answer === answer)
      ?.labelKey ?? null
  );
}
