// Shared password validation rules — used by both the client UI and the
// signup-validate Edge Function (copied verbatim there to keep client/server
// in lockstep without a build-time share).

export type PasswordRuleId =
  | "length"
  | "uppercase"
  | "lowercase"
  | "number"
  | "special";

export type PasswordRule = {
  id: PasswordRuleId;
  test: (pwd: string) => boolean;
};

export const PASSWORD_RULES: PasswordRule[] = [
  { id: "length", test: (p) => p.length >= 8 },
  { id: "uppercase", test: (p) => /[A-Z]/.test(p) },
  { id: "lowercase", test: (p) => /[a-z]/.test(p) },
  { id: "number", test: (p) => /[0-9]/.test(p) },
  {
    id: "special",
    test: (p) => /[^A-Za-z0-9]/.test(p),
  },
];

export function evaluatePassword(pwd: string): {
  passed: PasswordRuleId[];
  failed: PasswordRuleId[];
  score: number; // 0..5
  strength: "weak" | "medium" | "strong";
  allValid: boolean;
} {
  const passed: PasswordRuleId[] = [];
  const failed: PasswordRuleId[] = [];
  for (const rule of PASSWORD_RULES) {
    if (rule.test(pwd)) passed.push(rule.id);
    else failed.push(rule.id);
  }
  const score = passed.length;
  let strength: "weak" | "medium" | "strong" = "weak";
  if (score >= 5) strength = "strong";
  else if (score >= 3) strength = "medium";
  return { passed, failed, score, strength, allValid: failed.length === 0 };
}
