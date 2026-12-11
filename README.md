# KAFI MAIL — Dashboard

A responsive, Gmail-inspired outbound email workspace built with plain HTML, CSS and vanilla JavaScript. No framework, build step, or package installation is required.

## Project structure

```
Mail-dashbord/
├── index.html
├── css/
│   └── styles.css
├── js/
│   └── app.js
└── README.md
```

## Features

- Responsive dashboard layout with sidebar navigation and animated UI details.
- Overview, sent activity, drafts, scheduled placeholder, domains, sender addresses and settings views.
- Compose form with sender selection, recipient, subject and message body.
- Local browser storage for domain records, drafts, sent activity and API endpoint configuration.
- Search across locally recorded sender, recipient and subject details.
- Secure-backend integration point for the Cloudflare Worker API.
- No inbound mailbox or incoming-email storage is implemented.

## Run locally

Open `index.html` in a browser, or publish the repository with GitHub Pages. The site is static and requires no build command.

## Connect the email delivery API

1. Deploy the Cloudflare Worker from the separate KAFI MAIL backend repository.
2. Add the provider API credential as a Worker secret (for example, `BREVO_API_KEY`). Never add it to this repository or browser JavaScript.
3. Verify the sender identities with your email provider.
4. Open **Settings** in the dashboard and save the Worker endpoint ending in `/api/send`.
5. Use **Test connection** to check that the Worker root endpoint responds.

The dashboard sends a JSON POST request to the configured endpoint with this shape:

```json
{
  "from": "send@example.com",
  "to": "recipient@example.com",
  "subject": "Hello",
  "text": "Message body"
}
```

The current Worker integration expects the endpoint to accept the request and return a successful JSON response. If your deployed Worker uses a different request or response contract, align the frontend request in `js/app.js` with the Worker implementation.

## Important limitations

- Domain and sender entries are local setup records only. The dashboard does not publish DNS records, validate DNS, or verify senders with Brevo.
- Drafts and sent activity are stored in the current browser's `localStorage`; they are not synchronized across devices or users.
- The Sent list records a message after the API returns a successful response. It is not a provider-side delivery or inbox confirmation.
- Scheduled sending is a placeholder view; no scheduler is implemented.
- Incoming mail is intentionally not fetched, stored, or displayed.
- The endpoint test checks reachability only. It does not send a test email or verify sender authentication.

## Security

Keep all email-provider credentials in Cloudflare Worker secrets. Configure CORS/origin restrictions on the Worker for the deployed dashboard domain. Do not commit secrets, private keys, or service-account JSON to this repository.

## License

Add the license appropriate to your project before redistributing.


## Firebase multi-user setup

This dashboard now includes a Firebase Authentication and Cloud Firestore foundation.

1. Create a Firebase project and register a **Web App**.
2. Enable **Authentication → Sign-in method → Google** and **Email/Password**.
3. Copy the Web App config into `js/firebase-config.js`. The config is public client configuration; never put service-account credentials or Brevo API keys here.
4. Create a **Cloud Firestore** database.
5. Publish the rules from `firestore.rules` in Firebase Console → Firestore Database → Rules.
6. Add your dashboard domain to Firebase Authentication → Settings → Authorized domains.
7. Reload the dashboard and create an account or sign in.

### Data isolation

Workspace records are stored under `users/{uid}` in separate `domains`, `drafts`, and `sent` collections, with the Worker endpoint under `settings/workspace`. Firestore rules restrict every read and write to the authenticated user's own UID.

### Important

- Firebase Web App config is not a secret. Firestore Security Rules are the actual access boundary.
- Do not use Firebase Admin/service-account credentials in the browser.
- The current email send Worker must be configured separately. Its sender allowlist and CORS origin should be restricted before public multi-user use.
- This is the initial account and cloud-sync integration; it still needs a live Firebase project configuration and end-to-end testing before production use.
