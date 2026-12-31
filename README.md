# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/1a8e93e5-df5e-4d77-9dd9-6cc3dd781583

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/1a8e93e5-df5e-4d77-9dd9-6cc3dd781583) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Production is hosted on Cloudflare: the web on Pages (`https://field-hours.pages.dev`, published by
every push to `main`) and the API on Workers (by hand, with Wrangler). Do not use Lovable's
Share/Publish flow for this repository. Run the complete verification gate first, then follow
[`docs/CI.md`](docs/CI.md) and the applicable release document. Production migrations and deployments
require explicit operator approval.

## Can I connect a custom domain to my Lovable project?

Manage domains in the `field-hours` project of Cloudflare Pages. The production address is
`https://field-hours.pages.dev`. A new address must also be allowed in `ALLOWED_ORIGINS`
(`cloudflare/wrangler.jsonc`) and registered in Google ([`docs/GOOGLE_AUTH.md`](docs/GOOGLE_AUTH.md)).

## Photos of the front page

From [Burst](https://www.shopify.com/stock-photos/legal/terms), free for commercial use without naming anybody; only selling the
photo on its own is not allowed: `the-sunsets-over-a-city-rooftops-and-tall-cranes` (Tomáš Hustoles), `cement-truck-on-site`
(Shopify Partners), `five-construction-workers-on-break` (Matthew Henry) and `boats-and-cranes-lit-by-a-rising-sun` (Avelino Calvar
Martinez). They are in `src/assets/workday`; the page is `src/components/workday`.
