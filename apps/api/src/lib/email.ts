import type { ApiEnv } from "../env";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderTemplate(params: {
  eyebrow: string;
  heading: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footnote: string;
}): string {
  const ctaHtml =
    params.ctaLabel && params.ctaUrl
      ? `<p style="margin:24px 0;"><a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block;padding:12px 22px;background:#1a1a1a;color:#fafafa;text-decoration:none;font-size:14px;font-weight:700;border:1px solid #1a1a1a;">${escapeHtml(params.ctaLabel)}</a></p>`
      : "";

  return `<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#f0f0f0;color:#1a1a1a;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;">
  <div style="max-width:520px;margin:0 auto;background:#fafafa;border:1px solid #1a1a1a;padding:28px;">
    <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#6b6b6b;margin-bottom:14px;">${escapeHtml(params.eyebrow)}</div>
    <h1 style="margin:0 0 14px;font-size:22px;font-weight:400;line-height:1.2;letter-spacing:-0.03em;color:#1a1a1a;">${escapeHtml(params.heading)}</h1>
    <p style="margin:0;font-size:14px;line-height:1.65;color:#3d3d3d;">${escapeHtml(params.body)}</p>
    ${ctaHtml}
    <div style="margin-top:24px;padding-top:14px;border-top:1px solid #e0e0e0;font-size:12px;line-height:1.5;color:#6b6b6b;">${escapeHtml(params.footnote)}</div>
  </div>
</body>
</html>`;
}

function fromAddress(env: ApiEnv) {
  return {
    email: env.EMAIL_FROM || "auth@mumb.sh",
    name: "Mumb",
  };
}

export async function sendVerificationEmail(
  env: ApiEnv,
  params: { to: string; name?: string | null; url: string; lang?: "en" | "es" },
): Promise<{ sent: boolean; messageId?: string }> {
  if (!env.EMAIL) return { sent: false };
  const isEs = params.lang === "es";
  const greeting = params.name ? (isEs ? `Hola ${params.name}, ` : `Hi ${params.name}, `) : "";
  const res = await env.EMAIL.send({
    from: fromAddress(env),
    to: params.to,
    subject: isEs ? "Verifica tu correo de Mumb" : "Verify your Mumb email",
    text: isEs
      ? `${greeting}verifica tu cuenta de Mumb abriendo este enlace:\n\n${params.url}\n\nSi no creaste una cuenta en Mumb, puedes ignorar este correo.`
      : `${greeting}verify your Mumb account by opening this link:\n\n${params.url}\n\nIf you did not create a Mumb account, you can ignore this email.`,
    html: renderTemplate(
      isEs
        ? {
            eyebrow: "MUMB · CUENTA",
            heading: "Verifica tu dirección de correo.",
            body: `${greeting}confirma tu email para completar la configuración de tu cuenta de Mumb.`,
            ctaLabel: "Verificar correo",
            ctaUrl: params.url,
            footnote: "Si no creaste una cuenta en Mumb, puedes ignorar este mensaje.",
          }
        : {
            eyebrow: "MUMB · ACCOUNT",
            heading: "Verify your email address.",
            body: `${greeting}confirm your email to finish setting up your Mumb account.`,
            ctaLabel: "Verify email",
            ctaUrl: params.url,
            footnote: "If you did not create a Mumb account, you can safely ignore this message.",
          },
    ),
  });
  return { sent: true, messageId: res.messageId };
}

export async function sendResetPasswordEmail(
  env: ApiEnv,
  params: { to: string; name?: string | null; url: string; lang?: "en" | "es" },
): Promise<{ sent: boolean; messageId?: string }> {
  if (!env.EMAIL) return { sent: false };
  const isEs = params.lang === "es";
  const greeting = params.name ? (isEs ? `Hola ${params.name}, ` : `Hi ${params.name}, `) : "";
  const res = await env.EMAIL.send({
    from: fromAddress(env),
    to: params.to,
    subject: isEs ? "Restablece tu contraseña de Mumb" : "Reset your Mumb password",
    text: isEs
      ? `${greeting}restablece tu contraseña de Mumb usando este enlace:\n\n${params.url}\n\nSi no lo solicitaste, puedes ignorar este correo.`
      : `${greeting}reset your Mumb password using this link:\n\n${params.url}\n\nIf you did not request this, you can ignore this email.`,
    html: renderTemplate(
      isEs
        ? {
            eyebrow: "MUMB · SEGURIDAD",
            heading: "Restablece tu contraseña.",
            body: `${greeting}usa el enlace de abajo para elegir una nueva contraseña para tu cuenta de Mumb.`,
            ctaLabel: "Cambiar contraseña",
            ctaUrl: params.url,
            footnote: "Si no solicitaste cambiar tu contraseña, puedes ignorar este mensaje.",
          }
        : {
            eyebrow: "MUMB · SECURITY",
            heading: "Reset your password.",
            body: `${greeting}use the link below to choose a new password for your Mumb account.`,
            ctaLabel: "Reset password",
            ctaUrl: params.url,
            footnote: "If you did not request a password reset, you can safely ignore this message.",
          },
    ),
  });
  return { sent: true, messageId: res.messageId };
}

export async function sendAdminTestEmail(
  env: ApiEnv,
  to: string,
): Promise<{ sent: boolean; messageId?: string }> {
  if (!env.EMAIL) return { sent: false };
  const res = await env.EMAIL.send({
    from: fromAddress(env),
    to,
    subject: "Mumb · Cloudflare Email Service test",
    text: "Cloudflare Email Service is active on mumb.sh and wired into mumb-api (Better Auth).",
    html: renderTemplate({
      eyebrow: "MUMB · EMAIL SERVICE",
      heading: "Email sending is live.",
      body: "Cloudflare Email Service is connected to mumb-api from auth@mumb.sh. Verification and password reset emails are ready.",
      ctaLabel: "Open admin",
      ctaUrl: "https://mumb.sh/admin",
      footnote: "Sent via Cloudflare Email Service Workers binding.",
    }),
  });
  return { sent: true, messageId: res.messageId };
}
