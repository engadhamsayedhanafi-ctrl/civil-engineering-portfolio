# Portfolio admin setup

The portfolio stays a static site hosted on Netlify. Supabase provides email/password authentication, the shared content record, public image storage, and live database events. The admin page is separate at `/admin/` and is not linked from the public navigation.

## 1. Create Supabase resources

1. Create a Supabase project.
2. Open **SQL Editor**, paste `supabase/schema.sql`, and run it.
3. In **Authentication → Users**, create the admin user using the intended email and a password you keep private.
4. In SQL Editor, copy the final commented `UPDATE auth.users` statement from `supabase/schema.sql`, remove its leading `--` markers, and replace `YOUR_ADMIN_EMAIL` with that account's email. Run it once to grant the `portfolio_admin` application role used by row-level security.
5. In **Authentication → Providers / Sign-in**, disable public sign-ups. The admin page only provides sign-in.
6. In **Project Settings → API**, copy the Project URL and the publishable (or legacy anon) key into `js/supabase-config.js`. Never put the `service_role` key in browser code.

The content table is publicly readable so visitors can view the portfolio. Only an authenticated user with the `portfolio_admin` application role can change content or upload/delete images. The image bucket allows public reads and restricts writes to that same role.

## 2. Publish on a static host

Use a static host that serves the site over HTTPS and serves `admin/index.html` at `/admin/`. For Netlify, deploy the site folder and keep `admin/` in the deployed folder; future updates can be published through a connected Git repository or the Netlify dashboard.

Sign in at `https://YOUR_SITE/admin/`. The editor covers site identity, navigation, colors and fonts, page copy, social links, project and drawing images, section order, and section visibility. Image uploads are limited to JPEG, PNG, WebP, or GIF up to 10 MB.

Changes in the editor preview immediately. **Save changes** stores them in Supabase; the public page and other already-open visitors' pages receive the update through Supabase Realtime without a reload. The editor edits the existing project, skill, and drawing slots; adding arbitrary new page sections or new project/gallery slots is not part of this version.

Local `file://` preview uses the existing static HTML. Authentication and shared live saving require the configured Supabase project and a deployed HTTPS origin.
