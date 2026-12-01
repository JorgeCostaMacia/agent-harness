# Browser evidence

Read this file when the change shows in a browser: a page, a component, a style, a visible text, an email. A reviewer must see the change without the code and without running it: what is on the screen, where each click happens and what each action changes.

## Is it a browser change?

1. **The repository says so.** Its `AGENTS.md` can have one line for this:

   ```markdown
   - **Evidence:** browser. Run `<build command>`, then `<preview command>`, then open <url>. Visual files: `<path>`, `<path>`.
   ```

   When the line exists, use it: it gives the commands, the address and the paths that count as visual. A change outside those paths has no browser evidence. `**Evidence:** output` means that the repository has no screen.
2. **The repository says nothing.** Decide from the diff (`git diff --name-only origin/<base>...HEAD`). Pages, components, templates, styles and visible texts are visual. Handlers, endpoints, jobs and repositories are not. When the diff touches both, prove each part with its own form.
3. **You are not sure.** Ask the person. Never invent a visual change, and never skip one. When the repository has no `Evidence` line, propose it to the person, so the next pull request does not guess.

## Run each side

- Use the commands that the repository gives: its `Evidence` line, then its `AGENTS.md` or README, then the scripts of its build tool. When you find none, ask.
- Capture what goes to production. When the site is built (a static site, a bundle), build each side and serve the build output with the repository's preview command. A dev server can render differently from the build. Use a dev server only when the repository has no build.
- The "after" is the branch. The "before" is the base, in a worktree outside the repository (`git worktree add <temporary folder>/base origin/<base>`), with its dependencies installed from its lock file.
- Run one side at a time on the same address. Stop the server before you start the other side.
- Use the same data on both sides: the repository's seed or fixtures, never personal data.
- When a side cannot run locally (a missing service, data that only exists in another environment), say it in the evidence. Never show a side that you did not capture.

## Pick the tool

Use Playwright, and only when the repository already has it (`@playwright/test` or `playwright` in its dependencies). It gives screenshots and videos, and the same script runs on both sides. The script below is for Playwright for Node. With Playwright for another language (Python, .NET), write the same steps in that language.

- Always use the installation of the repository: the script below runs with `node` and loads Playwright from the repository's dependencies. Any other Playwright command runs the binary that the repository installed: `pnpm exec playwright`, `yarn playwright`, a script of the repository (`npm run <script>`), or `node_modules/.bin/playwright`. Never through a global installation. `npx` and `npm exec` are not that runner: they download what is missing.
- When the repository does not have Playwright, capture nothing. In the evidence, say that the change is visual and that the repository has no Playwright, and tell the person.
- When Playwright is installed but its browser is not, give the person the command that installs it (`playwright install chromium`, with one of the runners above).
- Never download a tool or a browser one-off (`npx`, `npm exec`, `dlx` and the like): an agent guard can block it, and should.

## Screenshots

- Capture desktop (1440 × 900) and mobile (390 × 844), on both sides. Show them in a table: one row for each width, one column for each side.
- When the change exists at one width only (for example a menu that shows only on mobile), capture that width and say why the other is missing.
- Add other variants (dark mode, a language, a tablet width) only when the change affects them.
- Use the same viewport, the same scroll position and the same crop on both sides. For a defect of a few pixels, add a close-up with the same crop and zoom on both sides.
- Wait until the page is stable, and turn off animations and the text caret.
- For an email, render its template with the same sample values on both sides, write the result to an HTML file, open the file and capture both widths.

## Videos

Record a flow: several steps, or an interaction whose result is not a single screen.

- Write the steps first. Each step is one action and one visible result.
- Frame the place of the action and its result. When the result shows far from the click (a toast, a side panel), keep both in the frame.
- Show the pointer, a mark on each click and each keyboard shortcut. Headless browsers draw none of them: use the script below.
- Move, click and type at a human pace, and wait about 1 s after each action.
- Keep each video under 60 s and 10 MB. Split a longer flow.
- Use the same viewports as the screenshots. Record mobile too when the flow changes there.
- When the flow changes, record both sides with the same steps.

### The script

Write it in the temporary folder of the evidence, never in the repository, and run it from the repository root (`node <temporary folder>/evidence.mjs`). It loads the Playwright of the repository. Change only the address and the steps.

```js
import { createRequire } from "node:module";
import { join } from "node:path";
import { tmpdir } from "node:os";

const requireFromRepository = createRequire(join(process.cwd(), "package.json"));
const { chromium } = loadPlaywright();
const outputDir = process.env.EVIDENCE_DIR ?? join(tmpdir(), "pr-evidence");
const pauseAfterAction = 1000;

function loadPlaywright() {
  for (const name of ["@playwright/test", "playwright"]) {
    try {
      return requireFromRepository(name);
    } catch {}
  }
  throw new Error("Playwright is not installed in this repository");
}

function drawPointerAndKeys() {
  const style = document.createElement("style");
  style.textContent = `
    #evidence-pointer { position: fixed; z-index: 2147483647; width: 18px; height: 18px; margin: -9px 0 0 -9px; border-radius: 50%; background: rgba(220, 38, 38, .85); border: 2px solid #fff; box-shadow: 0 0 0 1px rgba(0, 0, 0, .4); pointer-events: none; transition: transform .1s; }
    #evidence-pointer.down { transform: scale(.7); }
    .evidence-click { position: fixed; z-index: 2147483646; width: 44px; height: 44px; margin: -22px 0 0 -22px; border-radius: 50%; border: 3px solid rgba(220, 38, 38, .9); pointer-events: none; animation: evidence-click .6s ease-out forwards; }
    @keyframes evidence-click { from { transform: scale(.3); opacity: 1; } to { transform: scale(1.4); opacity: 0; } }
    #evidence-keys { position: fixed; z-index: 2147483647; left: 50%; bottom: 24px; transform: translateX(-50%); padding: 6px 14px; border-radius: 8px; background: rgba(17, 24, 39, .9); color: #fff; font: 600 16px system-ui, sans-serif; pointer-events: none; opacity: 0; transition: opacity .2s; }
  `;
  const pointer = document.createElement("div");
  pointer.id = "evidence-pointer";
  const keys = document.createElement("div");
  keys.id = "evidence-keys";
  let hideKeys;

  window.addEventListener("DOMContentLoaded", () => document.documentElement.append(style, pointer, keys));
  window.addEventListener("mousemove", (event) => {
    pointer.style.left = `${event.clientX}px`;
    pointer.style.top = `${event.clientY}px`;
  }, true);
  window.addEventListener("mousedown", (event) => {
    pointer.classList.add("down");
    const ring = document.createElement("div");
    ring.className = "evidence-click";
    ring.style.left = `${event.clientX}px`;
    ring.style.top = `${event.clientY}px`;
    document.documentElement.append(ring);
    setTimeout(() => ring.remove(), 600);
  }, true);
  window.addEventListener("mouseup", () => pointer.classList.remove("down"), true);
  window.addEventListener("keydown", (event) => {
    const modifiers = [event.ctrlKey && "Ctrl", event.metaKey && "⌘", event.altKey && "Alt", event.shiftKey && "Shift"].filter(Boolean);
    if (modifiers.length === 0 && event.key.length === 1) {
      return;
    }
    keys.textContent = [...modifiers, event.key === " " ? "Space" : event.key].join(" + ");
    keys.style.opacity = "1";
    clearTimeout(hideKeys);
    hideKeys = setTimeout(() => (keys.style.opacity = "0"), 1200);
  }, true);
}

async function clickSlowly(page, target) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) {
    throw new Error("The target is not visible");
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 25 });
  await page.waitForTimeout(300);
  await target.click();
  await page.waitForTimeout(pauseAfterAction);
}

async function typeSlowly(page, field, text) {
  await clickSlowly(page, field);
  await field.pressSequentially(text, { delay: 80 });
  await page.waitForTimeout(pauseAfterAction);
}

const browser = await chromium.launch();
const viewport = { width: 1440, height: 900 };
const context = await browser.newContext({ viewport, recordVideo: { dir: outputDir, size: viewport } });
await context.addInitScript(drawPointerAndKeys);
const page = await context.newPage();
await page.goto("http://localhost:8080/pricing");
await page.waitForTimeout(pauseAfterAction);

// The steps of the flow, for example:
await clickSlowly(page, page.getByRole("tab", { name: "Annual" }));
await typeSlowly(page, page.getByLabel("Coupon"), "WELCOME10");

await context.close();
console.log(await page.video().path());
await browser.close();
```

- The video is written when the context closes. The script prints its path.
- For mobile, use `viewport: { width: 390, height: 844 }`, `isMobile: true` and `hasTouch: true`, and the same size in `recordVideo`.
- For screenshots, the same script without `recordVideo` and without the `page.video()` line, which has no video to give then: `await page.screenshot({ path: join(outputDir, "after-desktop.png"), animations: "disabled", caret: "hide" })`.

### Convert

Playwright writes WebM. When `ffmpeg` is installed, convert the video to MP4, which every browser plays:

```bash
ffmpeg -i "<file>.webm" -c:v libx264 -pix_fmt yuv420p -movflags +faststart "<temporary folder>/after-flow.mp4"
```

For a short flow inside the text, a GIF:

```bash
ffmpeg -i "<temporary folder>/after-flow.mp4" -vf "fps=12,scale=900:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse" "<temporary folder>/after-flow.gif"
```

Both sides next to each other in one video:

```bash
ffmpeg -i before-flow.mp4 -i after-flow.mp4 -filter_complex "[0:v][1:v]hstack=inputs=2" -c:v libx264 -pix_fmt yuv420p before-after-flow.mp4
```

Without `ffmpeg`, attach the WebM file as it is.

## In the body

- Above each video, one sentence with the steps it shows and its duration. A video has no alt text, so the sentence is its only description: `Open the pricing page, select Annual and apply a coupon (24 s):`.
- GitHub shows a video as a player only when its URL is alone on a line. Put the absolute path of the file alone on the line under its sentence, and attach it as "Attaching files" says in the skill. When gh puts the video at the end of the body instead, move its URL under its sentence and apply the body again with `gh pr edit --body-file`.
- Screenshots go in their table. Give each image an alt text that says the side and the width.
