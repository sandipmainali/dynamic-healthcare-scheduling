export type BrevoEmail = {
  to: { email: string; name?: string | null };
  sender: { email: string; name: string };
  subject: string;
  html: string;
  text: string;
};

export async function sendBrevoEmail(email: BrevoEmail, apiKey: string) {
  if (!apiKey || apiKey === "xkeysib-paste-your-api-key-here") {
    throw new Error("A valid BREVO_API_KEY is required to send email");
  }

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": apiKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: email.sender,
      to: [email.to],
      subject: email.subject,
      htmlContent: email.html,
      textContent: email.text,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(`Brevo email delivery failed with HTTP ${response.status}`);
  }
}
