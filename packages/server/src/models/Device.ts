import { getDb } from '../db/connection.js';
import type { Device } from '../types/index.js';

export function upsertDevice(deviceId: string, userId: string): void {
  const db = getDb();
  db.run(
    `INSERT INTO devices (device_id, user_id, last_seen)
     VALUES (?, ?, datetime('now'))
     ON CONFLICT(device_id, user_id)
     DO UPDATE SET last_seen = datetime('now')`,
    [deviceId, userId],
  );
}

export function listDevices(): Device[] {
  const db = getDb();
  const stmt = db.prepare('SELECT * FROM devices ORDER BY last_seen DESC');

  const devices: Device[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject() as unknown as {
      device_id: string;
      user_id: string;
      last_seen: string;
    };
    devices.push({
      deviceId: row.device_id,
      userId: row.user_id,
      lastSeen: row.last_seen,
    });
  }
  stmt.free();
  return devices;
}
