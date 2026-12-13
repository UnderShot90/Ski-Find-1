// Sends one email through Brevo (https://developers.brevo.com/reference/send-transac-email).
// This is plain HTTPS rather than SMTP because many hosts block SMTP ports.
function isConfigured() {
    return Boolean(process.env.BREVO_API_KEY && process.env.EMAIL_FROM);
}

async function sendEmail({ to, subject, html }) {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
            sender: { name: 'Ski Find', email: process.env.EMAIL_FROM },
            to: [{ email: to }],
            subject,
            htmlContent: html
        }),
        signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error(`Brevo returned HTTP ${response.status}: ${await response.text()}`);
}

module.exports = { isConfigured, sendEmail };
