import cron from "node-cron";
import { markOverdueFees } from "./markOverdueFees";
import { sendWeeklyTeacherReports } from "./weeklyTeacherReport";

/**
 * Cloud Functions' onSchedule ran these on Google's infrastructure
 * regardless of anything else. A plain Node process can only run them
 * while it's alive — this process needs to stay running (see
 * express-server/README.md for keeping it up on the school's machine).
 */
export function startScheduledJobs(): void {
  // Daily at 01:00
  cron.schedule("0 1 * * *", () => {
    markOverdueFees().catch((err) => console.error("markOverdueFees failed:", err));
  });

  // Weekly, Sunday 20:00
  cron.schedule("0 20 * * 0", () => {
    sendWeeklyTeacherReports().catch((err) => console.error("weeklyTeacherReport failed:", err));
  });

  console.log("Scheduled jobs registered: daily fee sweep (01:00), weekly teacher report (Sun 20:00).");
  console.log("This process must keep running for those to actually fire.");
}
