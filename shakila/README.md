# Makeup by Shakila: live site + separate admin

| What | URL |
|---|---|
| Live website (customers) | `https://<your-domain>/` |
| Admin (Shakila only, password) | `https://<your-domain>/admin` |

## One-time setup on Vercel
1. Vercel -> Add New Project -> import this GitHub repo.
   **Root Directory: `shakila`**. Framework preset: Other. Deploy.
2. Project -> Storage -> Create **Blob** store and connect it to the project
   (this adds `BLOB_READ_WRITE_TOKEN`).
3. Project -> Settings -> Environment Variables: add `ADMIN_PASSWORD` (a long password only Shakila knows).
4. Redeploy once. Open `/admin`, enter the password, edit photos / prices / packages / text, press **Save and publish**.

Edits are stored in Blob (`shakila/content.json`, photos in `shakila/img/`) and the live site reads them on every visit, so no redeploy is needed for content changes.

## Files
- `public/index.html` live site (no editor code is shown to visitors, only `site.js`).
- `public/admin/index.html` password-gated editor.
- `api/*.js` serverless functions: `content` (public read), `login`, `save`, `upload` (password required).
