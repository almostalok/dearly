# Dearly

![Dearly homepage with birthday and anniversary Polaroids](preview.png)

[View the mobile layout](preview-mobile.png)

## Story collection

Choose from 12 designs for birthdays, anniversaries, apologies and love notes. New projects have six editable pages, including three tappable keepsakes, a sealed note and a photo album. The original illustrated birthday adventures are Moonlit Academy, The Birthday Buzz and Orbit Cat. Strawberry Sundays, Our Side A and Across the Miles are designed for couples.

[Browse the new collection](preview-collection.png) · [See the editor](preview-editor.png)

Preview starts at the current page. Choose **Sections → Add a story page** to insert a keepsake collection, secret note or finale into an older draft without replacing it. To change a keepsake message, select its artwork and edit the memory under **On tap**. To seal any page, open **Style** and select **Seal as a secret note**. The envelope is a visual surprise only. Use passcode protection for private content.

A mobile-first occasion website editor. The gallery, editor, phone and desktop previews and local projects work without provider credentials. Drafts live in IndexedDB in the current browser, profile and origin. Save a cloud copy before switching devices or clearing site data. Cloud saves are manual. Signing out leaves local drafts on the device.

## Local development

Use Node 24 and npm. From this directory run `npm ci` on a fresh checkout, then `npm run dev -- --hostname 127.0.0.1 --port 3421`. Open [Dearly](http://127.0.0.1:3421). Use `npm run build` and `npm start` for production. The npm pre-scripts bundle the standalone gift renderer. Restart dev after changing the renderer to refresh the publish bundle.

Choose a template, preview it and click **Use this template**. Select a layer on the canvas, double-click text or edit it in Style. Shift-click or drag around layers to select several. Use the arrows to nudge, Shift for a larger step, Ctrl/Cmd+D to copy and Ctrl/Cmd+Z to undo. On a phone, select the settings icon below the canvas to open Style. Use Sections to arrange the story. The desktop toggle stores independent position and size overrides while content stays shared.

## Cloud and publishing configuration

1. Start a new Supabase project. Execute `schema.sql` once in its SQL editor. Enable email magic links. Set the site URL and allowed redirect URL to the editor origin. Email authentication opens a session at that origin. Return to My projects after signing in.
2. Copy `.env.example` to `.env.local`. Set the Supabase URL, browser anon key and server service-role key. Set APP_ORIGIN to the exact origin you visit with no trailing slash. Protected deployments require this to be a publicly reachable HTTPS origin. Generate a DEARLY_KEY with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. Keep it private and stable. Replacing it invalidates saved account credentials and the rate-limit tokens of existing protected sites.
3. Register a [GitHub App](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app). Set the callback URL to `<APP_ORIGIN>/api/github`. Enable user authorization during installation. Request repository creation, metadata read and contents read/write. Use the app slug, client ID and secret in the matching environment entries. Install on a personal account. The publisher creates a dedicated private repository, verifies the repository marker and checks the branch head before updating it. Avoid manual commits in generated repositories.
4. Register an [external Vercel integration](https://vercel.com/docs/integrations/create-integration/submit-integration) with redirect URL `<APP_ORIGIN>/api/vercel`. Give it project and deployment read/write access, including permission to create projects. Enter its slug, client ID and secret. Set all variables in the editor hosting environment and rebuild. Keep server variables out of client bundles.
5. In My projects, open Cloud & connections. Connect each provider and return to the project. The cloud icon saves a version. Publish uploads optimized assets and saves the document, commits a website to GitHub and sends the same files to Vercel. The integration uses the deployment API directly. A git push outside Dearly does not publish changes. Disconnect removes the locally stored token. Revoke provider-side grants from the respective provider account.

## Privacy and operations

Public pages discourage indexing. Switching visibility does not revoke old links, repository history or copies. Each protected deployment encrypts the page and uploaded assets, places its key and salted passcode verifier in server environment variables, and checks a signed, HttpOnly session before serving content. It calls the editor rate limiter on unlock and fails closed if that service is unavailable. Keep each protected file below 4 MB. Public uploads accept up to 12 MB per file. Only publish media you have permission to use.

Cloud draft deletion clears the document and leaves deployment metadata, uploads, the repository and Vercel site intact. Remove these separately when retiring a site. The template catalog ships in code. Auth users and private media use Supabase's built-in records. Never share .env.local or server credentials.

## Validation

Run `npm test` for export, encryption, authentication, retry and deployment-status tests. With the development server running on the port above and Microsoft Edge installed, run `npx playwright test` for the browser suite. Test accounts are required to verify the live integrations.

Before production use, connect disposable accounts, cloud-save an edited page, restore it in a second browser and publish. Confirm private GitHub visibility and a working production alias. Republish an edit and check that the alias stays stable. On a separate protected site, test the gate and media URLs without a session, with an incorrect passcode and with the correct passcode. Disconnect, reconnect and retry a failed publish. These live checks are separate from the mocked provider tests.
