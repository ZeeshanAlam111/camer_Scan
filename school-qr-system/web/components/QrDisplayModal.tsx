"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

function sanitizeFilename(name: string): string {
  return name.trim().replace(/[^a-zA-Z0-9-_]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "qr-code";
}

export default function QrDisplayModal({
  title,
  subtitle,
  qrToken,
  onClose,
  studentName,
}: {
  title: string;
  subtitle: string;
  qrToken: string;
  onClose: () => void;
  studentName?: string;
}) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    QRCode.toDataURL(qrToken, { width: 600, margin: 2 }).then(setDataUrl);
  }, [qrToken]);

  const filename = `${sanitizeFilename(studentName || "student")}-qr-code.png`;

  return (
    <div className="fixed inset-0 bg-ink/40 flex items-start justify-center overflow-y-auto p-6 z-50">
      <div className="bg-surface rounded-lg border border-border max-w-sm w-full mt-10">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <p className="font-display text-xl text-ink">{title}</p>
          <button onClick={onClose} className="text-ink-muted hover:text-ink text-sm">Close</button>
        </div>
        <div className="p-6 text-center">
          <p className="text-sm text-ink-muted mb-4">{subtitle}</p>
          {dataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={dataUrl}
              alt="QR code"
              className="mx-auto rounded-md border border-border w-full max-w-[240px]"
            />
          ) : (
            <div className="h-[240px] flex items-center justify-center text-ink-muted text-sm">
              Generating…
            </div>
          )}

          <div className="mt-6 flex flex-col gap-2">
            {dataUrl && (
              <a
                href={dataUrl}
                download={filename}
                className="w-full rounded-md border border-register text-register py-2 text-sm font-medium hover:bg-register/5 inline-block"
              >
                Download QR code
              </a>
            )}
            <button
              onClick={onClose}
              className="w-full rounded-md bg-register text-white py-2 text-sm font-medium hover:bg-register-light"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
