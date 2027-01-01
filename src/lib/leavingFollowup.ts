import type { LeavingFollowupAnswer } from "./renewalPilotApi";

export const LEAVING_FOLLOWUP_TASK = "renewal_leaving_followup";

export const LEAVING_FOLLOWUP_OPTIONS = [
  { answer: "still_leaving", labelKey: "leavingFollowupStillLeaving" },
  { answer: "might_stay", labelKey: "leavingFollowupMightStay" },
  { answer: "wants_to_stay", labelKey: "leavingFollowupWantsToStay" },
] as const satisfies readonly {
  answer: LeavingFollowupAnswer;
  labelKey: string;
}[];
