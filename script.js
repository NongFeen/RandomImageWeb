let images = [];
let winners = [];
let spinLogs = [];
let isSpinning = false;

const IMAGE_WIDTH = 300; // px — must match .slot-image width in CSS

// ── STORAGE ──────────────────────────────────────────────────────────────────

function loadImages() {
  try {
    images = JSON.parse(localStorage.getItem("slotMachineImages") || "[]");
  } catch (e) {
    images = [];
  }
  updateImagesList();
  // Don't build strip on load — it gets built fresh every spin
}

function loadWinners() {
  try {
    winners = JSON.parse(localStorage.getItem("slotMachineWinners") || "[]");
  } catch (e) {
    winners = [];
  }
  updateWinnersList();
}

function loadLogs() {
  try {
    spinLogs = JSON.parse(localStorage.getItem("slotMachineLogs") || "[]");
  } catch (e) {
    spinLogs = [];
  }
}

function saveImages() {
  localStorage.setItem("slotMachineImages", JSON.stringify(images));
}
function saveWinners() {
  localStorage.setItem("slotMachineWinners", JSON.stringify(winners));
}
function saveLogs() {
  localStorage.setItem("slotMachineLogs", JSON.stringify(spinLogs));
}

// ── IMAGES ────────────────────────────────────────────────────────────────────

function addImage() {
  const nameInput = document.getElementById("imageName");
  const urlInput = document.getElementById("imageUrl");
  const oddInput = document.getElementById("oddValue");

  const name = nameInput.value.trim();
  const url = urlInput.value.trim();
  const odds = Math.max(1, parseInt(oddInput.value) || 1);

  if (!name) {
    alert("Please enter a picture name");
    return;
  }
  if (!url) {
    alert("Please enter an image URL");
    return;
  }

  images.push({ id: Date.now(), name, url, odds });
  nameInput.value = "";
  urlInput.value = "";
  oddInput.value = "1";

  saveImages();
  updateImagesList();
}

function removeImage(id) {
  images = images.filter((img) => img.id !== id);
  saveImages();
  updateImagesList();
  document.getElementById("result").textContent = "";
}

function updateImagesList() {
  const el = document.getElementById("imagesList");
  if (!images.length) {
    el.innerHTML =
      '<p style="color:#999;text-align:center">No images added yet</p>';
    return;
  }
  const total = images.reduce((s, img) => s + img.odds, 0);
  el.innerHTML = images
    .map((img) => {
      const pct = ((img.odds / total) * 100).toFixed(1);
      return `
      <div class="image-item">
        <div class="image-info">
          <img src="${img.url}" alt="preview"
               onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2250%22 height=%2250%22%3E%3Crect fill=%22%23ddd%22 width=%2250%22 height=%2250%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 text-anchor=%22middle%22 dy=%22.3em%22 fill=%22%23999%22 font-size=%2212%22%3E?%3C/text%3E%3C/svg%3E'">
          <div class="image-details">
            <div class="image-url" title="${img.url}">📎 ${img.name}</div>
            <div class="image-odds">Weight: ${img.odds} | Chance: ${pct}%</div>
          </div>
        </div>
        <button class="remove-btn" onclick="removeImage(${img.id})">Remove</button>
      </div>`;
    })
    .join("");
}

// ── WEIGHTED RANDOM ───────────────────────────────────────────────────────────

function selectWeightedRandom() {
  const total = images.reduce((s, img) => s + img.odds, 0);
  let r = Math.random() * total;
  for (const img of images) {
    r -= img.odds;
    if (r <= 0) return img;
  }
  return images[images.length - 1];
}

// ── SPIN ──────────────────────────────────────────────────────────────────────
//
// Strategy — build the strip fresh every spin:
//
//   [ LEAD_REPEATS copies ] [ winner ] [ TAIL images ] [ winner again ]
//
// We scroll from 0 (left edge) until the FINAL winner cell is centered
// in the viewport. Because we place the winner at a known index, the
// offset is exact — no rounding drift possible.
//
// The strip is horizontal (translateX).
// The viewport is IMAGE_WIDTH wide, so "center" offset = targetIndex * IMAGE_WIDTH.

const LEAD_REPEATS = 5; // full loops before the winner — enough to look random

function spinRoulette() {
  if (!images.length) {
    alert("Please add at least one image first");
    return;
  }
  if (isSpinning) return;
  isSpinning = true;

  const spinBtn = document.getElementById("spinBtn");
  const strip = document.getElementById("imageStrip");
  spinBtn.disabled = true;

  // 1. Pick winner
  const winner = selectWeightedRandom();

  // 2. Build the strip
  //    Layout: LEAD_REPEATS full loops + then the winner image once more at the end.
  //    Total images before the final winner = LEAD_REPEATS * images.length + winner's position in one loop.
  //
  //    We put images in natural order for the lead loops, then append one more
  //    single copy of the winner so its final index is deterministic.

  const leadImages = [];
  for (let r = 0; r < LEAD_REPEATS; r++) {
    images.forEach((img) => leadImages.push(img));
  }

  // Append the winner as the last image — this is what ends up centered
  const allImages = [...leadImages, winner];

  // Add 2-3 random images after the winner for visual interest
  const randomImageCount = Math.floor(Math.random() * 2) + 2; // 2 or 3 random images
  for (let i = 0; i < randomImageCount; i++) {
    const randomImg = images[Math.floor(Math.random() * images.length)];
    allImages.push(randomImg);
  }

  const winnerIndex = allImages.length - randomImageCount - 1; // Position of the winner (before the random ones)

  // Build HTML
  const FALLBACK =
    "data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22300%22 height=%22300%22%3E%3Crect fill=%22%23333%22 width=%22300%22 height=%22300%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 text-anchor=%22middle%22 dy=%22.3em%22 fill=%22%23999%22 font-size=%2232%22%3E?%3C/text%3E%3C/svg%3E";
  strip.innerHTML = allImages
    .map(
      (img) =>
        `<img src="${img.url}" alt="${img.name}" class="slot-image" onerror="this.src='${FALLBACK}'">`,
    )
    .join("");

  // 3. Reset to start (no transition)
  strip.style.transition = "none";
  strip.style.transform = "translateX(0px)";

  // Force reflow so the reset takes effect before we start animating
  strip.getBoundingClientRect();

  // 4. Calculate target offset dynamically based on actual track width
  //    Selector is always at the center of the viewport (50%).
  //    We want winner image center to line up with selector.
  const slotTrack = document.getElementById("slotTrack");
  const viewportCenter = slotTrack.offsetWidth / 2;
  let targetX = winnerIndex * IMAGE_WIDTH + IMAGE_WIDTH / 2 - viewportCenter;

  // Add random offset (±50% of IMAGE_WIDTH) for visual unpredictability
  const randomOffset = (Math.random() - 0.5) * IMAGE_WIDTH;
  targetX += randomOffset;

  // 5. Animate with CSS transition (ease-out for slowdown at end)
  const durationSec = Math.max(
    1,
    parseInt(document.getElementById("spinDuration").value) || 3,
  );
  strip.style.transition = `transform ${durationSec}s cubic-bezier(0.1, 0.7, 0.1, 1)`;
  strip.style.transform = `translateX(-${targetX}px)`;

  // 6. After animation ends, record winner
  setTimeout(
    () => {
      const winnerLabel =
        document.getElementById("winnerName").value.trim() || winner.name;

      // Show winner display
      const winnerDisplay = document.getElementById("winnerDisplay");
      winnerDisplay.innerHTML = `
      <img src="${winner.url}" alt="${winner.name}"
           onerror="this.src='${FALLBACK}'" />
      <div class="winner-info">
        <div>Picture: ${winner.name}</div>
        <div>Winner: ${winnerLabel}</div>
      </div>`;
      winnerDisplay.classList.add("show");

      // Log
      const logEntry = {
        timestamp: new Date().toISOString(),
        displayTime: new Date().toLocaleString(),
        displayText: winnerLabel,
        pictureName: winner.name,
        spinDuration: durationSec,
      };
      addWinner(winnerLabel, winner.name);
      spinLogs.push(logEntry);
      saveLogs();
      sendLogToServer(logEntry);

      spinBtn.disabled = false;
      isSpinning = false;
    },
    durationSec * 1000 + 50,
  ); // +50ms buffer for transition to fully settle
}

// ── WINNERS ───────────────────────────────────────────────────────────────────

function addWinner(winnerName, pictureName) {
  winners.push({
    id: Date.now(),
    number: winners.length + 1,
    winnerName,
    pictureName,
    timestamp: new Date().toLocaleString(),
  });
  updateWinnersList();
  saveWinners();
}

function updateWinnersList() {
  const el = document.getElementById("winnersList");
  if (!winners.length) {
    el.innerHTML = '<p style="color:#999;text-align:center">No winners yet</p>';
    return;
  }
  el.innerHTML = winners
    .map(
      (w) => `
    <div class="winner-item">
      <div style="flex:1">
        <span class="winner-number">${w.number}</span>
        <span>${w.winnerName} — ${w.pictureName}</span>
        <div style="font-size:0.75em;color:#999;margin-top:3px">${w.timestamp}</div>
      </div>
      <button class="winner-remove-btn" onclick="removeWinner(${w.id})">×</button>
    </div>`,
    )
    .join("");
}

function removeWinner(id) {
  winners = winners.filter((w) => w.id !== id);
  winners.forEach((w, i) => {
    w.number = i + 1;
  });
  updateWinnersList();
  saveWinners();
}

function clearWinners() {
  if (!winners.length) {
    alert("No winners to clear");
    return;
  }
  if (confirm("Are you sure you want to clear all winners?")) {
    winners = [];
    updateWinnersList();
    saveWinners();
  }
}

// ── EXPORT ────────────────────────────────────────────────────────────────────

function exportWinners() {
  if (!winners.length) {
    alert("No winners to export");
    return;
  }
  let csv = "Number,Winner,Picture,Timestamp\n";
  winners.forEach((w) => {
    const n = `"${w.winnerName.replace(/"/g, '""')}"`;
    const p = `"${w.pictureName.replace(/"/g, '""')}"`;
    csv += `${w.number},${n},${p},"${w.timestamp}"\n`;
  });
  downloadBlob(csv, "text/csv", `winners_${Date.now()}.csv`);
}

function downloadLogs() {
  if (!spinLogs.length) {
    alert("No logs to download");
    return;
  }
  let txt = "=== SLOT MACHINE LOGS ===\n";
  txt += `Generated: ${new Date().toLocaleString()}\n`;
  txt += `Total Spins: ${spinLogs.length}\n`;
  txt += "=".repeat(50) + "\n\n";
  spinLogs.forEach((log, i) => {
    txt += `[${i + 1}] ${log.displayTime}\n`;
    txt += `Winner: ${log.displayText}\n`;
    txt += `Picture: ${log.pictureName}\n`;
    txt += `Duration: ${log.spinDuration}s\n`;
    txt += "-".repeat(50) + "\n";
  });
  downloadBlob(txt, "text/plain", `spin_logs_${Date.now()}.txt`);
}

function downloadBlob(content, type, filename) {
  const blob = new Blob([content], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

// ── SERVER LOG ────────────────────────────────────────────────────────────────

function sendLogToServer(logEntry) {
  fetch("/api/log", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      displayText: logEntry.displayText,
      pictureName: logEntry.pictureName,
      spinDuration: logEntry.spinDuration,
      timestamp: logEntry.displayTime,
    }),
  })
    .then((r) => r.json())
    .then((d) => {
      if (d.success) console.log("✓ Log saved to server");
    })
    .catch(() => console.log("Offline mode — log saved locally"));
}

// ── INIT ──────────────────────────────────────────────────────────────────────

document.addEventListener("DOMContentLoaded", () => {
  loadImages();
  loadWinners();
  loadLogs();

  // Enter key navigation in form
  document.getElementById("imageName").addEventListener("keypress", (e) => {
    if (e.key === "Enter") document.getElementById("imageUrl").focus();
  });
  document.getElementById("imageUrl").addEventListener("keypress", (e) => {
    if (e.key === "Enter") document.getElementById("oddValue").focus();
  });
  document.getElementById("oddValue").addEventListener("keypress", (e) => {
    if (e.key === "Enter") addImage();
  });
});
