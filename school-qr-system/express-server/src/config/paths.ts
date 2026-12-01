import * as path from "path";

/**
 * Tailgate frame images are saved here instead of Cloud Storage — Firebase
 * Storage now requires the Blaze plan even for free-tier usage (changed
 * Feb 2026), which this local-only setup is specifically avoiding. Served
 * back out via express.static in index.ts.
 */
export const FRAMES_DIR = path.join(__dirname, "..", "..", "frames");
