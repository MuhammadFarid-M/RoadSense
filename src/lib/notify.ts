import type { NotificationType } from "@prisma/client";
import nodemailer, { type Transporter } from "nodemailer";
import { db } from "./db";

let transport: Transporter | null | undefined;
function mailer() {
  if (transport !== undefined) return transport;
  const host = process.env.SMTP_HOST;
  transport = host
    ? nodemailer.createTransport({
        host, port: Number(process.env.SMTP_PORT ?? 587),
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      })
    : null;
  return transport;
}
export const emailConfigured = () => !!process.env.SMTP_HOST;

/** Creates an in-app notification; also emails the user when they opted in AND SMTP is configured. */
export async function notify(userId: string, type: NotificationType, title: string, body: string, link?: string) {
  const n = await db.notification.create({ data: { userId, type, title, body, link } });
  const m = mailer();
  if (m) {
    const u = await db.user.findUnique({ where: { id: userId }, select: { email: true, emailAlerts: true } });
    if (u?.emailAlerts) {
      m.sendMail({ from: process.env.SMTP_FROM, to: u.email, subject: `RoadSense: ${title}`, text: `${body}${link ? `\n\n${link}` : ""}` })
        .catch((e: Error) => console.error("[mail] failed", e.message));
    }
  }
  return n;
}

export async function notifyMany(userIds: string[], type: NotificationType, title: string, body: string, link?: string) {
  await Promise.all(userIds.map((id) => notify(id, type, title, body, link)));
}

/** Posts a new complaint to an external department system when DEPARTMENT_WEBHOOK_URL is set. */
export async function sendDepartmentWebhook(payload: Record<string, unknown>): Promise<"sent" | "failed" | "not_configured"> {
  const url = process.env.DEPARTMENT_WEBHOOK_URL;
  if (!url) return "not_configured";
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(8000) });
    return r.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}
