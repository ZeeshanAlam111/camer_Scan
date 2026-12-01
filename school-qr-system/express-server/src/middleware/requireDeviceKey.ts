import type { Request, Response, NextFunction } from "express";

function getValidDeviceKeys(): string[] {
  return (process.env.GATE_DEVICE_KEYS || "").split(",").filter(Boolean);
}

export function requireDeviceKey(req: Request, res: Response, next: NextFunction) {
  const deviceKey = req.header("x-device-key") || "";
  if (!getValidDeviceKeys().includes(deviceKey)) {
    res.status(401).json({ allow: false, ok: false, reason: "unauthorized_device" });
    return;
  }
  next();
}
