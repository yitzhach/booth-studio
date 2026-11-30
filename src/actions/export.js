// The Export tab's actions: the PNG, the hero set, the AI render's pack and
// its render, the show pack, the hanging guide, elevations, the .glb, the
// saved views as PNGs, and Keep your work's and Something wrong?'s buttons.
// The Video tab's clip and batch are src/actions/video.js. Merged back into
// main.js's one action table with Object.assign. Moved out of src/main.js's
// boot() as it was (MAIN_SPLIT_PHASE.md, seam 14): `ctx` is boot's state,
// read and set through it, and the helpers these call.
import { escapeHTML as e } from "../model.js";
import { download } from "../storage.js";
import { readSession } from "../studio-session.js";
import { elevationsHTML } from "../elevations.js";
import { provider as aiProvider, render as aiRender } from "../ai-render.js";
import { hangingGuide } from "../guide.js";
import { showPack } from "../showpack.js";
import { recentErrors, reportText } from "../report.js";
import { heroShots } from "../polish.js";
import { pictureName, pictureSizes } from "../picture.js";

export function createExportActions(ctx) {
  const { makeAiPack, paintKeepSafe, renderInspector, runHeroSet, safeName, toast } = ctx;
  /**
   * The picture Save a picture drew, shown on a phone that can share files:
   * Save or share opens the phone's share sheet, Download the file saves it
   * as a computer would, Done closes. A share cancelled is no error; one the
   * phone refuses falls back to the download.
   * @param {File} file @param {number} long
   */
  function offerPicture(file, long) {
    const d = /** @type {HTMLDialogElement} */ (document.querySelector("#dialog"));
    const url = URL.createObjectURL(file);
    document.querySelector("#dialog-content").innerHTML =
      `<h2>Your booth</h2><img class="picture-preview" src="${url}" alt="A rendering of the front of the booth"/><p class="muted">A ${long} px rendering of the front of your booth, named ${e(file.name)}.</p><div class="button-row picture-actions"><button type="button" id="picture-done">Done</button><button type="button" id="picture-download">Download the file</button><button type="button" class="primary" id="picture-share">Save or share</button></div>`;
    const close = () => d.close();
    d.addEventListener("close", () => setTimeout(() => URL.revokeObjectURL(url), 1000), { once: true });
    /** @type {HTMLElement} */ (document.querySelector("#picture-done")).onclick = close;
    /** @type {HTMLElement} */ (document.querySelector("#picture-download")).onclick = () => {
      download(file, file.name);
      toast(`Saved ${file.name}.`);
    };
    /** @type {HTMLElement} */ (document.querySelector("#picture-share")).onclick = async () => {
      try {
        await navigator.share({ files: [file], title: ctx.p.name });
        close();
      } catch (err) {
        if (err?.name === "AbortError") return;
        download(file, file.name);
        toast(`This phone would not share it, so ${file.name} was downloaded instead.`);
      }
    };
    d.showModal();
  }
  return {
    // Report a problem (src/report.js): copied, never sent. Where the
    // clipboard is refused, the report opens in a dialog to copy by hand.
    "copy-report": async () => {
      const text = reportText({
        build: ctx.BUILD,
        href: location.href,
        userAgent: navigator.userAgent,
        viewport: `${innerWidth}×${innerHeight} @${devicePixelRatio}x`,
        signedIn: !!readSession(),
        project: ctx.p,
        assets: window.BOOTH_ASSETS,
        errors: recentErrors(),
      });
      try {
        await navigator.clipboard.writeText(text);
        toast("Problem report copied. Paste it into a message to whoever looks after Booth Studio.");
      } catch {
        const d = /** @type {HTMLDialogElement} */ (document.querySelector("#dialog"));
        document.querySelector("#dialog-content").innerHTML =
          `<h2>Problem report</h2><p class="muted">Select it all and copy it into a message. Nothing has been sent.</p><textarea class="report-text" readonly rows="14" aria-label="Problem report">${e(text)}</textarea><div class="button-row"><button class="primary" id="report-close">Done</button></div>`;
        /** @type {HTMLElement} */ (document.querySelector("#report-close")).onclick = () => d.close();
        d.showModal();
        /** @type {HTMLTextAreaElement} */ (document.querySelector(".report-text"))?.select();
      }
    },
    // The one place persist() is asked: Firefox answers with a permission
    // prompt, so it waits for this button (src/keep-safe.js).
    "keep-device-copy": async () => {
      let granted = false;
      const askable = typeof navigator.storage?.persist === "function";
      try {
        if (askable) granted = !!(await navigator.storage.persist());
      } catch {}
      toast(
        granted
          ? "This browser will keep this device's copy until you clear it yourself."
          : `${askable ? "This browser said no." : "This browser can't be asked to keep it."} Download a backup now and then, or sign in to keep your booths in your studio.`,
        !granted,
      );
      paintKeepSafe(true);
    },
    "show-pack": () => {
      download(
        new Blob([showPack(ctx.p)], { type: "text/html" }),
        safeName() + "-show-pack.html",
      );
      toast("Show pack downloaded: floor plan, inventory and packing list. Open it to print or save as PDF.");
    },
    guide: () => {
      download(
        new Blob([hangingGuide(ctx.p)], { type: "text/html" }),
        safeName() + "-hanging-guide.html",
      );
      toast("Hanging guide downloaded. Open it to print or save as PDF.");
    },
    "export-image": async () => {
      if (ctx.busy) return toast("Another export is still running: try again in a moment.");
      ctx.busy = true;
      const b = /** @type {HTMLButtonElement} */ (document.querySelector('[data-action="export-image"]'));
      b.disabled = true;
      b.textContent = "Rendering…";
      try {
        // The Video tab offers the same PNG without the size menu beside it,
        // so the menu is read when it is there and the remembered setting
        // used when it is not.
        const long = Number(/** @type {HTMLSelectElement} */ (document.querySelector("#export-size"))?.value) || ctx.exportLong,
          // A photograph has a shape of its own — its own pixels — and a
          // frame here would crop or letterbox it, so the frame is the 3D
          // booth's alone and photo mode keeps taking a width.
          blob = await (ctx.p.mode === "photo"
            ? ctx.photo.export(long)
            : ctx.scene?.export(long, { frame: ctx.exportFrame, custom: ctx.customFrame, place: ctx.framePlace.export }));
        if (!blob)
          throw new Error(
            "3D is not available. Photo exports and guides still work.",
          );
        download(blob, safeName() + "-" + ctx.p.mode + ".png");
        toast(`${long} px PNG exported.`);
      } catch (err) {
        toast(err.message, true);
      } finally {
        ctx.busy = false;
        renderInspector();
      }
    },
    // The guided share step's Save a picture (DEMO_PHASE.md, A6): the hero
    // set's Front shot, one PNG, named as a rendering (src/picture.js). A
    // phone draws it smaller than a computer, and a size the device refuses
    // is tried once more at 2048 px before the artist is told.
    "save-picture": async () => {
      if (ctx.busy || ctx.busyVideo) return toast("Another export is still running: try again in a moment.");
      if (!ctx.scene || ctx.p.mode !== "3d") return toast("3D is not available, so there is no booth to picture. The hanging guide still works.", true);
      ctx.busy = true;
      const b = /** @type {HTMLButtonElement | null} */ (document.querySelector('[data-action="save-picture"]'));
      if (b) {
        b.disabled = true;
        b.textContent = "Drawing your picture…";
      }
      try {
        const host = document.querySelector("#scene");
        const aspect = host?.clientWidth && host?.clientHeight ? host.clientWidth / host.clientHeight : 16 / 9;
        const front = heroShots(ctx.p, { aspect })[0].pose;
        const touch = !!globalThis.matchMedia?.("(pointer: coarse)").matches;
        const sizes = pictureSizes({ touch, max: ctx.scene.renderer?.capabilities?.maxTextureSize || 0 });
        /** @type {Blob | null} */
        let blob = null;
        let long = 0;
        let last = null;
        for (const n of sizes) {
          try {
            blob = await ctx.scene.export(n, { frame: "desktop", pose: front });
            long = n;
            if (blob) break;
          } catch (err) {
            last = err;
          }
        }
        if (!blob) throw last || new Error("The picture could not be drawn on this device.");
        const name = pictureName(ctx.p.name);
        const file = typeof File === "function" ? new File([blob], name, { type: "image/png" }) : null;
        // On a phone, a downloaded file lands in Files or Downloads, not the
        // camera roll the artist will post from. Where the phone can share
        // files, the picture is shown with a button for the share sheet
        // (Save Image, Messages, Instagram …). It waits for that tap because
        // the share sheet needs a tap of its own: the one on Save a picture
        // was spent while the picture was drawn.
        if (touch && file && navigator.canShare?.({ files: [file] })) offerPicture(file, long);
        else {
          download(blob, name);
          toast(`Saved ${name}: a ${long} px rendering of the front of your booth.`);
        }
      } catch (err) {
        toast(err.message, true);
      } finally {
        ctx.busy = false;
        renderInspector();
      }
    },
    "ai-pack": async () => {
      if (ctx.busy) return;
      ctx.busy = true;
      try {
        const pack = await makeAiPack();
        download(new Blob([JSON.stringify(pack)], { type: "application/json" }), safeName() + "-ai-render.json");
        toast(`AI render pack downloaded: ${pack.width} × ${pack.height} frame, depth and mask, and the scene in words.`);
      } catch (err) {
        toast(err.message, true);
      } finally {
        ctx.busy = false;
      }
    },
    "ai-render": async () => {
      if (ctx.busy) return;
      ctx.busy = true;
      try {
        // With no provider this is where it stops, and says why — before
        // three passes are rendered for nothing; with one, its image comes
        // back as a download.
        const out = await aiRender(aiProvider ? await makeAiPack() : null);
        download(out, safeName() + "-ai.png");
      } catch (err) {
        toast(err.message, true);
      } finally {
        ctx.busy = false;
      }
    },
    "hero-export": () => runHeroSet(),
    "export-glb": async () => {
      if (ctx.busy || !ctx.scene) return;
      ctx.busy = true;
      try {
        toast("Writing the booth as .glb…");
        const blob = await ctx.scene.exportGLB();
        download(blob, safeName() + ".glb");
        toast(`Booth exported as .glb · ${(blob.size / 1048576).toFixed(1)} MB. Opens in SketchUp (with the glTF importer), Blender and AR viewers.`);
      } catch (err) {
        toast(err.message || "The .glb could not be written.", true);
      } finally {
        ctx.busy = false;
      }
    },
    elevations: () => {
      download(new Blob([elevationsHTML(ctx.p)], { type: "text/html" }), safeName() + "-elevations.html");
      toast("Elevations downloaded: a floor plan and every hung wall, to scale. Print at 100%.");
    },
    "views-export": async () => {
      if (ctx.busy || !ctx.scene) return;
      const views = ctx.p.views || [];
      if (!views.length) return;
      ctx.busy = true;
      const back = ctx.scene.pose();
      try {
        for (const [i, v] of views.entries()) {
          toast(`Rendering ${i + 1} of ${views.length}: ${v.name}…`);
          ctx.scene.applyPose(v);
          const blob = await ctx.scene.export(ctx.exportLong, { frame: ctx.exportFrame, custom: ctx.customFrame, place: ctx.framePlace.export });
          if (blob) download(blob, `${safeName()}-${v.name.replace(/[^a-z0-9-]+/gi, "-").replace(/^-|-$/g, "") || "view-" + (i + 1)}.png`);
        }
        toast(`${views.length} views exported as ${ctx.exportLong} px PNGs.`);
      } catch (err) {
        toast(err.message, true);
      } finally {
        ctx.scene.applyPose(back);
        ctx.busy = false;
      }
    },
  };
}
