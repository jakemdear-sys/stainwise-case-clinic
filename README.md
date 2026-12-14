# Stainwise Case Clinic

Build a modern, clinical-grade web application and educational game for pathology residents called **SignOutDx** (with a subtle tagline: "Diagnostic Efficiency & Hematopathology Sign-Out Simulator").

### 1. Visual Aesthetic & Layout

- Use a sleek, dark-mode "digital pathology workstation" aesthetic (deep slate/charcoal backgrounds, crisp white text, subtle cyan and emerald accents for diagnostic states, and amber/red alerts for budget warnings).

- Divide the main gameplay screen into a **3-column workstation layout**:

  - **Left Panel (Clinical & Case Tray):** Case selector list (showing completion badges and high scores), Patient Clinical Vignette, and a live **Lab Budget Gauge** (starts at 100 points per case).

  - **Center Panel (Virtual Microscope Viewer):** Large interactive image canvas supporting smooth mouse-wheel zoom, click-and-drag pan, a reset-zoom button, and quick-toggle tabs for unlocked views (Low-Power H&E 4x, High-Power H&E 40x, and any unlocked IHC stains). Include an image credit/license footer line below the viewer.

  - **Right Panel (Workup & Sign-Out Console):** Organized buttons to order diagnostic tests, plus a "Submit Final Diagnosis" selector.

### 2. Core Gameplay Loop & Economy

- **Starting State:** Each case begins with a 100-point Lab Budget, the Clinical Vignette, and ONLY the Low-Power H&E (4x) unlocked.

- **Diagnostic Actions (Clickable Buttons):**

  - **Examine High-Power H&E (40x):** Free (0 pts) — unlocks the 40x H&E image tab.

  - **Order IHC Stains (-15 pts each):** Clean grid of toggleable buttons for `CD20`, `CD3`, `BCL2`, `BCL6`, `CD10`, `CD5`, `CD23`, `Cyclin D1`, `LEF1`, `SOX11`, `Ki-67`, `MNDA`, and `Kappa/Lambda ISH`. Clicking a stain deducts 15 points, unlocks that stain's image tab (if uploaded) AND displays a realistic pathology readout text card in the console.

  - **Order Flow Cytometry / FISH (-25 pts each):** Buttons for `Flow Cytometry` and `FISH Panel (t(14;18) / t(11;14))`. Deducts 25 points and reveals the text report.

- **Submit Final Diagnosis:** A dropdown/button allowing the resident to select from: *Reactive Follicular Hyperplasia*, *Follicular Lymphoma*, *Mantle Cell Lymphoma*, *CLL/SLL*, or *Nodal Marginal Zone Lymphoma*, then click **"Sign Out Case"**.

### 3. AI Attending Debrief Modal

- When the resident clicks "Sign Out Case", trigger an AI Attending evaluation (using Lovable AI / Anthropic Claude) that compares the resident's selected diagnosis, remaining Lab Budget, and exact list of ordered stains against the case's stored Answer Key and Ideal Minimum Panel.

- Display a clean scorecard modal showing:

  - **Diagnostic Accuracy** (Correct / Incorrect)

  - **Stewardship Efficiency Score** (Remaining Budget + comparison of ordered stains vs. Ideal Minimum Panel, highlighting any wasted/redundant stains)

  - **Attending Teaching Pearls** (Concise bullet points tailored to what the resident missed or did well)

  - **"Next Case" button**.

### 4. Built-in Cases & No-Code Admin Case Manager

- **Pre-load 5 playable starter cases** (Reactive Follicular Hyperplasia, Follicular Lymphoma, Mantle Cell Lymphoma, CLL/SLL, and Nodal Marginal Zone Lymphoma) using clean placeholder histology graphics and complete realistic stain readouts so the app works immediately out of the box.

- **Add an "Admin / Case Builder" tab** (password-protected or toggleable in the top nav) where I can easily create new cases, upload my own anonymized PNG/JPG images for Low-Power H&E, High-Power H&E, and individual IHC stains, enter the expected stain text readouts, set the Ideal Minimum Panel, and save directly to the database.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://stainwise-case-clinic.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/0e2517da-b4e2-5359-9f4d-b0794c421823).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
