const STYLES: Record<string, string> = {
  present: "bg-allow/10 text-allow",
  paid: "bg-allow/10 text-allow",
  pending: "bg-pending/10 text-pending",
  overdue: "bg-deny/10 text-deny",
  scan_success: "bg-allow/10 text-allow",
  scan_denied_fee_due: "bg-deny/10 text-deny",
  scan_denied_unregistered: "bg-deny/10 text-deny",
  scan_denied_invalid: "bg-deny/10 text-deny",
  scan_denied_already_scanned_today: "bg-pending/10 text-pending",
  tailgate_alert: "bg-alert/10 text-alert",
};

const LABELS: Record<string, string> = {
  present: "Present",
  paid: "Paid",
  pending: "Pending",
  overdue: "Overdue",
  scan_success: "Allowed",
  scan_denied_fee_due: "Denied — fee due",
  scan_denied_unregistered: "Denied — not registered",
  scan_denied_invalid: "Denied — invalid card",
  scan_denied_already_scanned_today: "Already scanned today",
  tailgate_alert: "Tailgate suspected",
};

export default function StatusBadge({ status }: { status: string }) {
  const style = STYLES[status] || "bg-border text-ink-muted";
  const label = LABELS[status] || status;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${style}`}
    >
      {label}
    </span>
  );
}
