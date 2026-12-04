import fetch from 'node-fetch';

export async function handler(event) {
    let fields;

    try {
        fields = JSON.parse(event.body || '{}');
    } catch {
        return jsonResponse(400, { error: 'Invalid request body' });
    }

    const { name, email, message } = fields;

    if (!name || !email || !message) {
        return jsonResponse(400, { error: 'Name, email and message are required' });
    }

    const {
        VITE_DOMAIN,
        NETLIFY_EMAILS_SECRET,
        CONTACT_FROM_EMAIL,
        CONTACT_TO_EMAIL
    } = process.env;

    if (!VITE_DOMAIN || !NETLIFY_EMAILS_SECRET || !CONTACT_FROM_EMAIL || !CONTACT_TO_EMAIL) {
        console.error('contact-form-mail: missing one or more required environment variables');
        return jsonResponse(500, { error: 'Email is not configured' });
    }

    try {
        const response = await fetch(
            `${VITE_DOMAIN}/.netlify/functions/emails/contact`,
            {
                headers: {
                    'netlify-emails-secret': NETLIFY_EMAILS_SECRET,
                },
                method: 'POST',
                body: JSON.stringify({
                    from: CONTACT_FROM_EMAIL,
                    to: CONTACT_TO_EMAIL,
                    subject: `New mail from ${name}`,
                    parameters: {
                        name,
                        email,
                        message
                    },
                }),
            }
        );

        if (!response.ok) {
            const detail = await response.text();
            console.error(`contact-form-mail: email provider returned ${response.status}: ${detail}`);
            return jsonResponse(502, { error: 'Email failed to send' });
        }

        return jsonResponse(200, { sent: true });
    } catch (error) {
        console.error('contact-form-mail: request to email handler failed', error);
        return jsonResponse(502, { error: 'Email failed to send' });
    }
}

function jsonResponse(statusCode, body) {
    return {
        statusCode,
        body: JSON.stringify(body),
    };
}
