// Loads the full version on phones that have been unlocked. The paid questions arrive from
// /api/pro after a valid code is entered (see app.js "unlock") and are kept on this phone so the
// app keeps working offline. This runs before app.js so the extra questions are there from the start.
(function () {
  const PRO = (window.PRO = { active: !!self.FULL_BUILD, full: !!self.FULL_BUILD, error: null });
  if (PRO.full) return;
  try {
    const token = localStorage.getItem("ark-pro-token");
    const bundle = localStorage.getItem("ark-pro-bundle");
    if (token && bundle) {
      (0, eval)(bundle);
      PRO.active = true;
    }
  } catch (e) {
    PRO.error = String(e);
    console.warn("full version failed to load", e);
  }
})();
