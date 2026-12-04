import fetch from 'node-fetch';

const MAILGUN_API_HOSTS = {
    us: 'https://api.mailgun.net',
    eu: 'https://api.eu.mailgun.net',
};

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
        NETLIFY_EMAILS_PROVIDER_API_KEY: apiKey,
        NETLIFY_EMAILS_MAILGUN_DOMAIN: domain,
        NETLIFY_EMAILS_MAILGUN_HOST_REGION: region = 'us',
        CONTACT_FROM_EMAIL: from,
        CONTACT_TO_EMAIL: to,
    } = process.env;

    const apiHost = MAILGUN_API_HOSTS[region.trim().toLowerCase()];

    if (!apiKey || !domain || !from || !to || !apiHost) {
        console.error('contact-form-mail: missing or invalid Mailgun environment variables');
        return jsonResponse(500, { error: 'Email is not configured' });
    }

    const form = new URLSearchParams({
        from,
        to,
        subject: `New mail from ${name}`,
        text: `Email from ${name} (${email})\n\n${message}`,
        html: `<h4>Email from ${escapeHtml(name)} ${escapeHtml(email)}</h4><p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>`,
    });

    // Lets you reply straight to the visitor from your inbox.
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        form.set('h:Reply-To', email);
    }

    try {
        const response = await fetch(`${apiHost}/v3/${domain.trim()}/messages`, {
            method: 'POST',
            headers: {
                Authorization: `Basic ${Buffer.from(`api:${apiKey.trim()}`).toString('base64')}`,
            },
            body: form,
        });

        if (!response.ok) {
            const detail = await response.text();
            console.error(`contact-form-mail: Mailgun returned ${response.status}: ${detail}`);
            return jsonResponse(502, { error: 'Email failed to send' });
        }

        return jsonResponse(200, { sent: true });
    } catch (error) {
        console.error('contact-form-mail: request to Mailgun failed', error);
        return jsonResponse(502, { error: 'Email failed to send' });
    }
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function jsonResponse(statusCode, body) {
    return {
        statusCode,
        body: JSON.stringify(body),
    };
}
