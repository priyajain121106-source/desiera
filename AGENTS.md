<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep the SEO admin panel out of the route tree; protect Blog editing under `_authenticated` and recheck admin roles in server functions.
- Keep AI blog drafting in server-only code behind an authenticated server function that independently rechecks the admin role; static GitHub Pages output cannot execute Gateway requests.
