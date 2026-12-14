<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Game rules (costs, budget, scoring) live in `src/lib/game.ts`, shared by browser and server; tests in `src/test/game.test.ts`. Why: one source for the economy.
- Answer keys (`case_answer_keys`) are read only on the server with the admin client, after the caller is verified; never send them to the browser before sign-out. Why: residents must not see answers.
- Resident pages live under `src/routes/_authenticated/` (client-only gate); sign-in is `/auth`. Why: sessions live in the browser.
- The Case Builder is guarded by the shared `ADMIN_PASSWORD` plus an encrypted cookie (`src/lib/admin.server.ts`); every admin server function calls `requireAdmin()`. Why: the owner chose one shared password, no admin accounts.
- Case images sit in the private `case-images` bucket and reach the browser as signed URLs; uploads go through one-time signed upload slots. Why: the workspace blocks public files.
- Shared query options are in `src/lib/queries.ts`. Why: loaders, components and invalidation use the same keys.
