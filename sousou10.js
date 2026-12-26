// Sousou freemium (sousou10.sql) : carte « Mon abonnement » dans le profil. Seulement si sou_version() = 10 : le lot 11 (sousou11.js) remplace cette carte.
// Le verrou des limites (membres, tontines) est posé en SQL (sou_trg_freemium*) : l'erreur remonte dans le toast existant.
(() => {
  const actif = uneFois(() => q(sb.rpc('sou_version')).then(v => Number(v) === 10), false);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  async function html() {
    if (!(await actif())) return '';
    let l = null;
    try { l = await q(sb.rpc('sou_limites')); } catch (e) { return ''; }
    const pro = l.plan === 'pro';
    const ligne = (n, v) => `<li><b>${esc(v)}</b> ${esc(n)}</li>`;
    return `<section class="carte" id="abonnement"><h2>Mon abonnement</h2>
      <p class="petit muted" style="margin:0 0 8px">${pro ? 'Vous êtes sur le plan <b>Pro</b>.' : 'Vous êtes sur le plan <b>Gratuit</b>.'} Sousou ne touche jamais l’argent : l’abonnement ne fixe que les limites de votre compte.</p>
      <ul class="petit" style="margin:0 0 8px">${ligne('membre(s) par tontine', l.membres_max)}${ligne('tontine(s) active(s)', l.tontines_max)}${ligne('annonce(s) épinglée(s)', l.epinglees_max)}</ul>
      ${pro ? '<p class="muted petit">Merci de soutenir Sousou !</p>'
        : '<p class="petit muted">Envie de plus ? Le passage Pro (30 membres, 10 tontines, 3 annonces épinglées, export PDF, historique illimité) arrive bientôt.</p>'}
      </section>`;
  }

  let prevu = false;
  const balayer = () => {
    if (prevu) return;
    prevu = true;
    requestAnimationFrame(async () => {
      prevu = false;
      if (!/^#\/compte\b/.test(location.hash)) return;
      const app = document.getElementById('app');
      if (!app || app.querySelector('#abonnement')) return;
      const cartes = app.querySelectorAll('section.carte');
      const ancre = [...cartes].find(c => /Mon nom dans les groupes/.test(c.textContent)) || cartes[0];
      const h = await html();
      if (h && ancre) ancre.insertAdjacentHTML('afterend', h);
    });
  };
  new MutationObserver(balayer).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('hashchange', () => setTimeout(balayer, 0));
})();
