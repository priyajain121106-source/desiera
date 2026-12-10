# Add AI-assisted blog drafting

## What will change

Add a “Draft with AI” option to the protected Blog editor. An admin enters a topic and key points, receives an editable DESI ERA blog title, excerpt, and article body, then chooses whether to apply it to the form. It will not save or publish automatically, and existing posts will not be changed unless the admin applies and saves a draft.

## Implementation

- Add a server-side generation function that requires a signed-in user and rechecks the `admin` role before calling the AI Gateway.
- Discover the workspace’s current text model and supported surface, install and type-check the official Gateway SDK, and stream the completed response server-side. Validate the inputs and generated fields, and sanitize article HTML with the existing blog sanitizer before returning it.
- Add an in-editor dialog for the topic and key points, with clear generation/loading/error states and an explicit “Use draft” action. Applying a result fills the title, excerpt, and rich-text content only; it does not save or publish.
- Verify the protected editor, generated-draft handoff, type/build diagnostics, and route behavior. One short end-to-end generation may use normal workspace AI usage; the result remains unsaved.

## Technical details and limitation

- Keep the Gateway call in server execution only; use the existing authenticated server-function and admin-role checks. Record this security boundary in `AGENTS.md`.
- No database migration or changes to storefront styling, tracking, SEO, or existing blog records are planned.
- The AI feature requires the app’s server functions. A static GitHub Pages export cannot run model requests; use the server-capable Lovable-hosted app for the admin drafting flow.