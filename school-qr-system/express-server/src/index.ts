import * as dotenv from "dotenv";
dotenv.config();

import * as fs from "fs";
import express from "express";
import cors from "cors";

import { FRAMES_DIR } from "./config/paths";
import { registerStudentRouter } from "./routes/registerStudent";
import { reissueQrTokenRouter } from "./routes/reissueQrToken";
import { gateRouter } from "./routes/gate";
import { requireAdminAuth } from "./middleware/requireAdminAuth";
import { requireDeviceKey } from "./middleware/requireDeviceKey";
import { startFeeStatusSync } from "./watchers/feeStatusSync";
import { startScheduledJobs } from "./jobs";

if (!fs.existsSync(FRAMES_DIR)) {
  fs.mkdirSync(FRAMES_DIR, { recursive: true });
}

const app = express();

app.use(cors({ origin: process.env.ALLOWED_ORIGIN || "http://localhost:3000" }));
app.use(express.json({ limit: "5mb" })); // tailgate frames arrive as base64, can be a few hundred KB

app.use("/frames", express.static(FRAMES_DIR));

/**
 * IMPORTANT: auth middleware is scoped to each route's EXACT path, not to
 * the shared "/api" prefix. Mounting middleware at "/api" (e.g.
 * app.use("/api", requireAdminAuth, router)) would run requireAdminAuth
 * for every request under /api/* — including gate-device requests like
 * /api/gateVerify — before Express ever checks which router actually owns
 * that path. Scoping each middleware to its specific path (e.g.
 * "/api/gateVerify") avoids that: a request only triggers the middleware
 * registered for its own exact path.
 */
app.use("/api/registerStudent", requireAdminAuth);
app.use("/api/reissueQrToken", requireAdminAuth);
app.use("/api/gateVerify", requireDeviceKey);
app.use("/api/tailgateAlert", requireDeviceKey);
app.use("/api/uploadTailgateFrame", requireDeviceKey);

app.use("/api", registerStudentRouter);
app.use("/api", reissueQrTokenRouter);
app.use("/api", gateRouter);

app.get("/health", (_req, res) => res.json({ ok: true }));

const port = parseInt(process.env.PORT || "4000", 10);

app.listen(port, () => {
  console.log(`Local backend listening on http://localhost:${port}`);
  startFeeStatusSync();
  startScheduledJobs();
});
