"use client";

import { useEffect, useState } from "react";
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebaseClient";
import StatusBadge from "@/components/StatusBadge";

interface GateLogRow {
  id: string;
  deviceId: string;
  eventType: string;
  studentId?: string;
  timestamp: Date;
  meta?: Record<string, unknown>;
}

export default function GateActivityPage() {
  const [logs, setLogs] = useState<GateLogRow[]>([]);

  useEffect(() => {
    const q = query(collection(db, "gateLogs"), orderBy("timestamp", "desc"), limit(50));
    const unsubscribe = onSnapshot(q, (snap) => {
      setLogs(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            deviceId: data.deviceId,
            eventType: data.eventType,
            studentId: data.studentId,
            timestamp: data.timestamp?.toDate?.() ?? new Date(),
            meta: data.meta,
          };
        })
      );
    });
    return unsubscribe;
  }, []);

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <p className="font-display text-3xl text-ink mb-1">Gate activity</p>
      <p className="text-sm text-ink-muted mb-6">
        Live feed of the most recent 50 scans and tailgate alerts.
      </p>

      <div className="bg-surface border border-border rounded-lg divide-y divide-border">
        {logs.map((log) => (
          <div
            key={log.id}
            className={`flex items-center justify-between px-4 py-3 ${
              log.eventType === "tailgate_alert" ? "bg-alert/5" : ""
            }`}
          >
            <div className="flex items-center gap-3">
              <StatusBadge status={log.eventType} />
              <span className="text-sm text-ink-muted font-mono">{log.deviceId}</span>
              {log.eventType === "tailgate_alert" && log.meta && (
                <span className="text-xs text-alert font-mono flex items-center gap-2">
                  {String(log.meta.peopleCount)} crossed / {String(log.meta.scanCount)} scanned
                  {typeof log.meta.frameUrl === "string" && log.meta.frameUrl && (
                    <a
                      href={log.meta.frameUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      view frame
                    </a>
                  )}
                </span>
              )}
            </div>
            <span className="text-xs text-ink-muted font-mono">
              {log.timestamp.toLocaleTimeString()}
            </span>
          </div>
        ))}
        {logs.length === 0 && (
          <div className="px-4 py-10 text-center text-ink-muted text-sm">
            No gate activity yet — events will appear here as devices scan.
          </div>
        )}
      </div>
    </div>
  );
}
