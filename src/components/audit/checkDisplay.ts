import { AuditCheck } from "@/lib/api";

export const META_DESCRIPTION_NOTE =
  "Note: AI summaries read the full description; character limits are for SERP preview safety.";

export function isMetaDescriptionCheck(
  check: Pick<AuditCheck, "title"> | null | undefined
): boolean {
  return /meta\s*description/i.test(check?.title || "");
}

export interface CheckStatusBadge {
  label: string;
  color: string;
  background: string;
}

export function getCheckStatusBadge(
  check: Pick<AuditCheck, "title" | "status" | "severity" | "length">
): CheckStatusBadge {
  if (!isMetaDescriptionCheck(check)) {
    if (check.status === "strong") {
      return {
        label: "STRONG",
        color: "var(--accent-emerald)",
        background: "rgba(20,108,46,0.12)",
      };
    }
    if (check.status === "needs_work") {
      return {
        label: "NEEDS WORK",
        color: "var(--accent-amber)",
        background: "rgba(179,38,30,0.12)",
      };
    }
    return {
      label: (check.status || "PRIORITY").toString().toUpperCase(),
      color: "var(--accent-amber)",
      background: "rgba(179,38,30,0.18)",
    };
  }

  const severity =
    check.severity ||
    (check.status === "strong"
      ? "pass"
      : check.status === "priority"
      ? "fail"
      : "warning");

  if (severity === "pass") {
    return {
      label: "PASS",
      color: "var(--accent-emerald)",
      background: "rgba(20,108,46,0.12)",
    };
  }
  if (severity === "warning") {
    let label = "WARNING";
    if (typeof check.length === "number") {
      if (check.length > 160) label = "MINOR WARNING";
      else if (check.length < 120) label = "SHORT";
    }
    return {
      label,
      color: "var(--accent-warning)",
      background: "var(--accent-warning-bg)",
    };
  }
  return {
    label: "FAIL",
    color: "var(--accent-amber)",
    background: "rgba(179,38,30,0.12)",
  };
}

export function getMetaCharCount(
  check: Pick<AuditCheck, "title" | "length" | "message" | "evidence"> & {
    length?: number;
  }
): number | null {
  if (!isMetaDescriptionCheck(check)) return null;
  if (typeof check.length === "number" && Number.isFinite(check.length)) {
    return check.length;
  }
  // Legacy reports stored the count inside the evidence string.
  const match = (check.message || check.evidence || "").match(
    /(\d+)\s*characters?/i
  );
  return match ? Number(match[1]) : null;
}

export function getMetaDescriptionNote(
  check: Pick<AuditCheck, "title" | "note">
): string | null {
  if (!isMetaDescriptionCheck(check)) return null;
  return check.note || META_DESCRIPTION_NOTE;
}
