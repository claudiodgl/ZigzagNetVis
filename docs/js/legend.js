// legend.js -- category legend. Each chip carries the shared ".chipLab_<label>"
// class so the selection engine can coordinate it with the other views. Clicking
// a chip selects that label (Ctrl+click adds to the selection).

import { safe } from "./util.js";

export function buildLegend(legendEl, meta, { onPick }) {
  legendEl.innerHTML = "";
  for (const cat of meta.categories) {
    const chip = document.createElement("span");
    chip.className = "chip chipLab_" + safe(cat);
    chip.dataset.label = cat;
    chip.innerHTML = `<span class="swatch" style="background:${meta.colors[cat]}"></span>${meta.short[cat] || cat}`;
    chip.addEventListener("click", (e) => onPick(cat, e.ctrlKey || e.metaKey));
    legendEl.appendChild(chip);
  }
}
