// Support / Donate screen. Free for everyone (not part of the paid unlock).
// Fill in the details below; anything left empty is simply not shown.
// To add a QR code, put the image in assets/donate/ (e.g. assets/donate/gcash-qr.png) and set qr to its path.
self.DONATE = {
  message: "Hi, future architect! I made ArkiPasa so every Architect board taker can practice for free. If it helped you, you can support it by buying me a coffee. It keeps the app running and helps me add more questions.",
  thanks: "Salamat sa kape! ☕ Every coffee, big or small, means a lot and goes straight into making this reviewer better. Thank you for your support, and laban lang! See you on the list of new Architects. 🧡",
  wallets: [
    { name: "InstaPay QR", qr: "assets/donate/instapay-qr.png", accountName: "MA*K AN***O B.",
      note: "Scan with GCash, Maya or any bank app that supports InstaPay / QR Ph, then type any amount. Mobile no. +63 977 323 ••••. Transfer fees may apply." },
    // { name: "GCash", number: "09XX XXX XXXX", accountName: "J*** D.", qr: "assets/donate/gcash-qr.png" },
    // { name: "Maya",  number: "09XX XXX XXXX", accountName: "J*** D.", qr: "" },
    // { name: "Bank (BDO)", number: "0000 0000 0000", accountName: "Juan Dela Cruz", qr: "" },
  ],
  links: [
    // { label: "PayPal", url: "https://paypal.me/yourname" },
    // { label: "Ko-fi",  url: "https://ko-fi.com/yourname" },
  ],
};

(function () {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const D = self.DONATE || {};
  const wallets = (D.wallets || []).filter((w) => w && (w.number || w.qr));
  const links = (D.links || []).filter((l) => l && l.url);
  const hasAny = wallets.length || links.length;

  function renderDonate() {
    const app = document.getElementById("app");
    app.innerHTML = `
      <h2>Support this reviewer</h2>
      <p class="sub">${esc(D.message || "")}</p>
      ${!hasAny ? `<div class="card muted">Donation details coming soon.</div>` : ""}
      ${wallets.map((w, i) => `
        <div class="card donate">
          <h3 class="grp">${esc(w.name || "E-wallet")}</h3>
          ${w.qr ? `<img class="donate-qr" src="${esc(w.qr)}" alt="${esc(w.name || "")} QR code" loading="lazy" />` : ""}
          ${w.number ? `<div class="donate-num"><strong>${esc(w.number)}</strong>
            <button class="btn ghost small-btn" data-copy="${i}">Copy number</button></div>` : ""}
          ${w.accountName ? `<div class="muted">Account name: ${esc(w.accountName)}</div>` : ""}
          ${w.note ? `<p class="muted small">${esc(w.note)}</p>` : ""}
          ${w.qr ? `<a class="btn ghost small-btn" href="${esc(w.qr)}" download>Save QR image</a>` : ""}
        </div>`).join("")}
      ${links.length ? `<div class="actions">${links.map((l) => `<a class="btn" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label || "Donate")}</a>`).join("")}</div>` : ""}
      ${D.thanks ? `<div class="card donate-thanks">${esc(D.thanks)}</div>` : ""}
      <p class="muted small" style="margin-top:18px">Donations are optional and don't unlock anything. Every feature you have now stays free.</p>`;
    app.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
      const num = wallets[+b.dataset.copy].number.replace(/\s+/g, "");
      try { await navigator.clipboard.writeText(num); b.textContent = "Copied ✓"; }
      catch { b.textContent = num; }
      setTimeout(() => (b.textContent = "Copy number"), 2000);
    }));
  }

  window.EXTRA_VIEWS = Object.assign(window.EXTRA_VIEWS || {}, { donate: renderDonate });
})();
