interface GenerateVerifyEmailTemplateInput {
  userName: string;
  verificationUrl: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function generateVerifyEmailTemplate({
  userName,
  verificationUrl,
}: GenerateVerifyEmailTemplateInput): string {
  const safeName = escapeHtml(userName);
  const safeUrl = escapeHtml(verificationUrl);

  return `
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Verify your email</title>
  </head>
  <body style="margin:0;padding:0;background:#f6f7fb;font-family:Arial,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border-radius:10px;overflow:hidden;">
            <tr>
              <td style="padding:28px 28px 12px 28px;">
                <h1 style="margin:0;font-size:24px;line-height:1.35;">Verify your email address</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:0 28px 10px 28px;">
                <p style="margin:0;font-size:15px;line-height:1.6;">Hi ${safeName},</p>
              </td>
            </tr>
            <tr>
              <td style="padding:0 28px 18px 28px;">
                <p style="margin:0;font-size:15px;line-height:1.6;">
                  Please confirm your email by clicking the button below. This link expires in 24 hours and can be used once.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:0 28px 26px 28px;">
                <a
                  href="${safeUrl}"
                  style="display:inline-block;background:#111827;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-size:14px;font-weight:600;"
                >
                  Verify Email
                </a>
              </td>
            </tr>
            <tr>
              <td style="padding:0 28px 28px 28px;">
                <p style="margin:0;font-size:13px;line-height:1.6;color:#4b5563;">
                  If the button does not work, copy and paste this URL into your browser:
                </p>
                <p style="margin:8px 0 0 0;font-size:13px;line-height:1.6;word-break:break-all;color:#111827;">
                  ${safeUrl}
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
  `.trim();
}
