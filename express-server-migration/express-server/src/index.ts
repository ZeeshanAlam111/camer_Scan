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

// Admin-only endpoints — the web portal sends a Firebase ID token
app.use("/api", requireAdminAuth, registerStudentRouter);
app.use("/api", requireAdminAuth, reissueQrTokenRouter);

// Gate-device endpoints — authenticated by device key instead
app.use("/api", requireDeviceKey, gateRouter);

app.get("/health", (_req, res) => res.json({ ok: true }));

const port = parseInt(process.env.PORT || "4000", 10);

app.listen(port, () => {
  console.log(`Local backend listening on http://localhost:${port}`);
  startFeeStatusSync();
  startScheduledJobs();
});
