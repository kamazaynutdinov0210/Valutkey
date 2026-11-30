# Automation Limitations

- Automation flags and reminders are local notes only. VaultKey has no adapter registry, job queue, or provider integrations.
- VaultKey never changes a password at a provider and never scrapes or automates an arbitrary website.
- Applications filters reflect the local flag; they do not authorize or perform any remote change.
- Opening a provider page does NOT mean the password changed.
- MFA, CAPTCHA, rate limits, and provider security restrictions are never bypassed.
- The assisted change-password flow records a new secret only after the user explicitly confirms that the provider accepted it.
