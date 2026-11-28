# Nayan Suthar — Portfolio

A cinematic, responsive portfolio for a web and app developer. The visual direction follows the supplied Obsidian reference, with project and contact information adapted for Nayan.

## Stack

- Vite and TypeScript for local development and the production build
- Motion for scroll progress and entrance animation
- CSS for layout, responsive behavior, hover effects, and reduced motion support
- Locally bundled Bebas Neue and DM Sans fonts

## Run locally

```bash
npm ci
npm run dev
```

Open the local URL printed by Vite.

## Build for your own host

```bash
npm run build
```

Upload the generated `dist/` folder to any static host. The Vite base path is relative, so the build can also be served from a subdirectory. No server, environment variables, or database are required.

## Edit the portfolio

- `index.html`: text, project cards, links, and page structure
- `projects/*/index.html`: individual SmartShala, ZopiqNow, and AegisLead case studies
- `src/styles.css`: colors, typography, layout, and responsive rules
- `src/case-study.css`: shared case study layout and responsive styles
- `src/main.ts`: navigation and motion effects
- `public/assets/case-studies/`: screenshots captured from the products' public websites
- `public/assets/`: temporary images and locally bundled skill logos; replace the photos with your own later

The current hero portrait is AI-generated and **does not depict Nayan**. The two supporting images are also generated placeholders. Project links, email, GitHub, and LinkedIn came from Nayan. A direct Google Play URL for ZopiqNow was not supplied, so its card links to the project website.

The skill logos in `public/assets/tech/` come from [Simple Icons](https://simpleicons.org/), except the Codex mark from [Lobe Icons](https://github.com/lobehub/lobe-icons). Their visible gray shades are based on the brands' original colors. They are stored with the site, so the published page does not depend on an icon CDN.

## Responsive check

`npm run check:responsive` checks 320, 360, 390, 768, 1024, and 1440 pixel widths, loaded images, JavaScript errors, and the mobile menu. It uses an installed Chrome browser; set `CHROME_PATH` if Chrome is in a different location. Screenshots are written to ignored `outputs/`.
