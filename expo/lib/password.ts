export const MIN_PASSWORD = 8;

/** Why a password change can't go ahead, in the user's words; empty when it can. */
export function passwordChangeProblem(current: string, next: string): string {
  if (!current) return "Enter your current password.";
  if (next.length < MIN_PASSWORD) return `Use a new password of at least ${MIN_PASSWORD} characters.`;
  if (next === current) return "Choose a new password that differs from your current one.";
  return "";
}
