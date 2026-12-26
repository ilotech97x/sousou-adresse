/* Sousou, 11e lot (sousou11.sql) : page « Tarifs » (#/plus : gratuit depuis le lot 13), coordonnées pour recevoir un versement, aide au versement dans la tontine,
   avis sur la caisse sécurisée. Tout est caché tant que sou_version() < 11. Les prix et les limites viennent de la base. Seul nom global ajouté : APP.l11. */
(() => {
  'use strict';
  const L = APP.l11 = {};
  L.actif = uneFois(() => q(sb.rpc('sou_version')).then(v => Number(v) >= 11), false);
  const jourLong = d => fmt(String(d).length > 10 ? d : d + 'T12:00:00', { day: 'numeric', month: 'long', year: 'numeric' });
  // sur téléphone, la page change dans une transition : l'élément attendu peut arriver un instant après vue()
  const trouver = async (sel, ms = 2000) => { const fin = Date.now() + ms; let e; while (!(e = document.querySelector(sel)) && Date.now() < fin) await new Promise(ok => setTimeout(ok, 40)); return e; };
  const ibanLisible = i => String(i || '').replace(/(.{4})(?=.)/g, '$1 ');
  const telL = t => /^0\d{9}$/.test(t) ? t.replace(/(..)(?=.)/g, '$1 ') : t;
  const copier = async (texte, quoi) => { try { await navigator.clipboard.writeText(texte); toast(quoi + ' copié.'); } catch (e) { toast(quoi + ' : ' + texte); } };

  // ---------------------------------------------------------------- tarifs : gratuit
  const caisse = souhait => `<section class="carte" id="caisse"><h2>Et pour déposer l’argent dans une vraie caisse ?</h2>
      <p>Garder l’argent d’un groupe est réservé aux établissements autorisés en France. Sousou n’en est pas un : <b>aujourd’hui, l’argent passe directement entre vous.</b></p>
      <p>Nous voulons proposer une caisse tenue par un établissement agréé : chacun y déposerait sa cotisation et la cagnotte partirait toute seule au bon moment. Ce service <b>n’existe pas encore</b>. Dites-nous s’il vous serait utile.</p>
      <button type="button" class="btn btn-sec btn-plein" data-l11="caisse" aria-pressed="${!!souhait}">${souhait ? '✓ C’est noté : retirer mon avis' : 'Oui, cela me serait utile'}</button></section>`;
  const plus = async () => {
    attente();
    if (!await L.actif()) return aller('#/aide');
    const souhait = moi ? await q(sb.rpc('sou_caisse_souhait')).catch(() => false) : false;
    vue(`<div class="wrap sou tarifs"><h1>Combien ça coûte ?</h1>
      <section class="carte plus-zero"><b>0 €</b><p>Sousou est gratuit pour tout le monde, organisateur compris. <b>Sousou ne prend rien sur votre argent</b> : ni pourcentage, ni abonnement, ni frais de dossier.</p></section>
      <section class="carte"><h2>Tout est compris</h2><ul><li>Jusqu’à 30 membres par tontine et 10 tontines en même temps.</li><li>Tours, rappels, journal, engagement signé, attestation pour la banque.</li><li>Départ, impayé, pause ou arrêt : les votes et les comptes entre membres.</li></ul>
        <a class="btn btn-p btn-plein" href="#/creer">Créer une tontine</a></section>
      ${caisse(souhait)}</div>`);
    $('#app').onclick = async ev => {
      const b = ev.target.closest('[data-l11="caisse"]'); if (!b) return;
      if (!moi) return aller('#/connexion?retour=' + encodeURIComponent('#/plus'));
      b.disabled = true;
      try { const oui = await q(sb.rpc('sou_caisse_souhait', { oui: b.getAttribute('aria-pressed') !== 'true' })); toast(oui ? 'Merci, votre avis compte.' : 'Avis retiré.'); b.closest('section').outerHTML = caisse(oui); }
      catch (err) { toast(erreur(err), true); b.disabled = false; }
    };
  };
  APP.pages.plus = plus; APP.pages.tarifs = plus;

  // ---------------------------------------------------------------- accueil sans compte et aide : le prix, dit tout de suite
  // pendant une transition, l'ancienne page est encore là un instant : on repasse une fois, sans rien doubler
  const deuxFois = f => async () => { await f(); setTimeout(f, 700); };
  L.visiteur = deuxFois(async () => {
    if (!await L.actif()) return; const h = await trouver('.hero-s .hero-exemple'); if (!h || h.parentElement.querySelector('.hero-prix')) return;
    h.insertAdjacentHTML('afterend', '<p class="hero-prix"><b>Gratuit pour tous, 0 % sur les cotisations.</b> <a href="#/plus">Ce qui est compris</a></p>');
  });

  // ---------------------------------------------------------------- profil : coordonnées pour recevoir
  const profilPlus = async () => {
    if (!moi || !/^#\/compte\b/.test(location.hash) || !await L.actif() || document.getElementById('mesMoyens')) return;
    const m = await q(sb.rpc('sou_mes_moyens')).catch(() => null);
    const ancre = (await trouver('#fNomP'))?.closest('section'); if (!ancre || document.getElementById('mesMoyens')) return;
    ancre.insertAdjacentHTML('afterend', `<section class="carte" id="mesMoyens"><h2>Pour recevoir la cagnotte</h2>
        <p class="petit muted" style="margin:0 0 10px">Quand c’est votre tour, seuls les membres qui doivent vous verser voient ces informations. Le reste du temps, personne ne les voit. Sousou ne prélève et n’encaisse rien.</p>
        <form class="f" id="fMoyens" novalidate><label>IBAN <span class="aide">(facultatif, sur votre RIB)</span><input class="champ" name="iban" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="42" placeholder="FR76 …" value="${esc(ibanLisible(m?.iban))}"></label>
          <label>Titulaire du compte<input class="champ" name="titulaire" autocomplete="name" maxlength="80" value="${esc(m?.titulaire || ((profil?.prenom || '') + ' ' + (profil?.nom || '')).trim())}"></label>
          <label>Téléphone pour un paiement mobile <span class="aide">(facultatif, Wero par exemple)</span><input class="champ" name="telephone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" value="${esc(m?.telephone || '')}"></label>
          <button class="btn btn-sec">Enregistrer</button>${m ? '<button type="button" class="lien-petit" data-l11="vider">Effacer mes coordonnées</button>' : ''}</form></section>`);
    const f = $('#fMoyens'), envoyer = async (p, message) => { try { await q(sb.rpc('sou_moyens_enregistrer', { p })); toast(message); document.getElementById('mesMoyens')?.remove(); await profilPlus(); return true; } catch (err) { toast(erreur(err), true); return false; } };
    f.addEventListener('submit', async ev => { ev.preventDefault(); ev.stopPropagation(); const b = f.querySelector('button'); b.disabled = true;
      if (!await envoyer(Object.fromEntries(new FormData(f)), 'Coordonnées enregistrées.')) b.disabled = false; });
    f.addEventListener('click', ev => { if (ev.target.closest('[data-l11="vider"]')) envoyer({}, 'Coordonnées effacées.'); });
  };
  L.compte = deuxFois(profilPlus);

  // ---------------------------------------------------------------- tontine : à qui, combien, quelle référence (la base ne répond qu'à celui qui doit verser)
  let dernier = null;   // la page se redessine toute seule : le bloc revient sans clignoter
  const bloc = v => {
    const l = (n, val, brut, quoi) => `<div class="verser-l"><span>${n}</span><b>${esc(val)}</b><button type="button" class="btn btn-sec btn-s" data-copie="${esc(brut)}" data-quoi="${esc(quoi)}" aria-label="Copier : ${esc(quoi)}">Copier</button></div>`;
    if (!v.iban && !v.telephone) return `<p class="petit muted verser" style="margin:0">${esc(v.beneficiaire)} n’a pas encore indiqué d’IBAN dans Sousou : demandez-lui comment verser.</p>`;
    return `<details class="plus-options verser"><summary>Voir comment verser à ${esc(v.beneficiaire)}</summary><div class="verser-z">
      ${v.iban ? l('Titulaire', v.titulaire, v.titulaire, 'Titulaire') + l('IBAN', ibanLisible(v.iban), v.iban, 'IBAN') : ''}${v.telephone ? l('Téléphone (Wero)', telL(v.telephone), v.telephone, 'Téléphone') : ''}
      ${l('Montant', eur(v.montant), String(v.montant).replace('.', ','), 'Montant')}${l('Motif du virement', v.reference, v.reference, 'Motif')}
      <p class="petit muted" style="margin:0">Coordonnées données par ${esc(v.beneficiaire)} le ${esc(jourLong(v.maj_le))}, non vérifiées par Sousou. Un doute ? Appelez avant de verser. Le virement se fait dans l’appli de votre banque.</p></div></details>`;
  };
  L.tontine = async id => {
    const poser = () => { const g = document.querySelector('.carte-agir .glisse'); if (!g || !dernier || dernier.id !== id || !dernier.v) return; const vieux = document.querySelector('.carte-agir .verser'), ouvert = vieux?.open; vieux?.remove(); g.insertAdjacentHTML('beforebegin', bloc(dernier.v)); const n = document.querySelector('.carte-agir details.verser'); if (n && (ouvert || dernier.ouvert)) n.open = true;
      n?.addEventListener('toggle', () => { dernier.ouvert = n.open; });
      document.querySelector('.carte-agir .verser')?.addEventListener('click', ev => { const b = ev.target.closest('[data-copie]'); if (b) copier(b.dataset.copie, b.dataset.quoi); }); };
    if (!await trouver('.carte-agir', 600)) return;
    poser();
    if (!await L.actif()) return;
    const v = await q(sb.rpc('sou_verser_a', { t_id: id })).catch(() => null);
    if (dernier && dernier.id === id && JSON.stringify(dernier.v) === JSON.stringify(v) && document.querySelector('.carte-agir .verser')) return;
    dernier = { id, v, ouvert: dernier?.id === id && dernier.ouvert }; poser();
  };
  L.donnees = async j => (await L.actif()) ? Object.assign(j, await q(sb.rpc('sou_mes_donnees11')).catch(() => ({}))) : j;
})();
