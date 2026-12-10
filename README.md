# Green Digital UAE — Phase 01 / Hero V2

Client concept, not a live production site. Original source retained as vanilla HTML, CSS, JavaScript and WebGL2. The revised design uses a warm ivory editorial layout with deep forest-green atlas and sculptural city geometry.

## Open locally (Windows)

1. Extract the ZIP into a new folder (keep a backup of the Claude version).
2. Double-click `start-preview.bat` to start a server. Open http://localhost:5173/ if the browser does not open automatically. If Python or Node is not installed, open `index.html` directly instead.
3. Scroll down from the top. The globe camera, city reveals, routes and chapter content are driven by a single normalized scroll progress. Scroll back up to rewind. The market buttons scroll to their matching timeline position.

No npm install, API keys or external services are required. The local Earth image is embedded in JS; the project can also open directly from disk. The standalone HTML preview supplied separately embeds all the same styles/scripts.

## Changes
- Native scroll-scrub timeline; removed autonomous camera movement, cursor parallax, pulsing routes and idle animation. Used the existing dependency-free renderer rather than introducing GSAP or rebuilding in React.
- Original temporary wordmark, premium editorial composition and forest/ivory color system.
- Natural Earth overview coastlines and NASA Blue Marble surface imagery; procedural stylized Dubai/Riyadh skyline models remain original.
- Restrained route widths, material/lighting revisions and sharper typography.
- WebGL2 renderer plus on-demand CPU Canvas software projection using the same camera and mesh geometry for browsers without WebGL2.
- Existing CTA dialogs, navigation, and client-provided audience metrics preserved. No submission is sent; future sections remain out of scope.

## Verification
JavaScript syntax checked. Rendered in headless Chromium by embedding the local files (container disallows navigation to localhost/file URLs and WebGL2 contexts). Tested the CPU renderer at 1440×900 and 390×844: forward/reverse scroll, stationary camera/route values, CTA opening, and no horizontal overflow on mobile. Browser console had no errors in those tests. GPU/WebGL visual quality and GPU FPS are not verified here; validate on your own machine before presenting to the client. Exact city geometry and coastlines are stylized and not survey-grade. This is Phase 01 only.

# Phase 02 / Homepage V3
The approved Hero V2 is preserved, including the original scene assets, shaders, camera director, and responsive hero styles. The previous placeholder has been replaced by ten complete editorial content sections and a footer. No additional WebGL or 3D models have been introduced. New sections use local CSS, original illustrative SVG graphics, IntersectionObserver reveals, and scroll-linked 2D paths.

Open `index.html` directly or use `start-preview.bat`. The separately provided standalone HTML contains all required CSS and JS inlined. No install is required for direct-file preview.

New functionality: real section navigation, six-service accordion, two-way expansion selector, objective-aware consultation panels, media kit requests, and newsletter prototype. All form submissions are demo-only; no data is transmitted or persisted. Editorial themes, media artwork, and founder branding are illustrative, not published content or a founder photo. No official contact details, logo, confirmed media kit, or legal policies were supplied.

Verification: headless Chromium at 1440×900 and 390×844. Hero forward and reverse scroll, services accordion, expansion direction and market selection, objective preselection, newsletter demo and navigation tested without page errors or horizontal overflow. WebGL/GPU-specific visual testing remains to be performed on a compatible local computer; headless rendering used the existing software fallback if WebGL2 was unavailable.

# Phase 03 / Homepage V4 — Editorial motion
The approved hero scene, camera director, fallback, shaders, and hero styles are unchanged from V3. The lower homepage now uses an independent dependency-free, reversible scroll-progress choreography: masked headline lines, staggered metrics, artwork curtain reveals, parallax layers, 2D route drawing, process line and node progression, animated service/market content changes, and restrained hover transitions. Motion runs on scroll/resize and does not introduce new 3D models. Reduced-motion preferences are respected and button positions remain stable during scroll.

Verification: Chromium at 1440×900 and 390×844, 95 motion elements, scroll progress forward/reverse, service accordion and expansion direction interaction, no page errors and no horizontal overflow. GPU-specific WebGL remains unverified. Forms are still demonstration-only. Open index.html or the standalone preview.

## V5 motion update
Below the hero, viewport-triggered Web Animations API reveals replay on re-entry, with visible 0.95–2 second transitions, artwork wipes, count-ups, animated connection routes and in-view decorative motion. The hero scene files are unchanged. Open index.html in Chrome or Edge (not a static document preview). If your operating system enables reduced motion, the website intentionally displays its accessible motion-free version. The enquiry and subscription forms remain concept-only.
