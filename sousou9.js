/* Sousou, 9e lot : désaccords (statut « Contestée »), invitations par lien et QR code, annonces épinglées, clôture et historique, transparence,
   rappels réglables, et accueil avec démonstration « Exemple ». Tout est caché tant que sou_version() < 9 (sousou9.sql).
   Les montants et les états viennent de la base ; ce fichier les affiche. Composants communs : UI (commun/composants.js). Aucun nom global en plus de APP.l9. */
(() => {
  'use strict';
  const L = APP.l9 = {};
  const ico = d => `<svg class="ic" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const PIN = ico('M12 17v5M8 3h8l-1 7 3 3H6l3-3z'), SHIELD = ico('M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4'), FLAG = ico('M5 21V4M5 4h11l-2 4 2 4H5');
  const jourC = d => fmt(String(d).length > 10 ? d : d + 'T12:00:00', { day: 'numeric', month: 'long' });
  const jourLong = d => fmt(String(d).length > 10 ? d : d + 'T12:00:00', { day: 'numeric', month: 'long', year: 'numeric' });
  const rythme = p => p === 'mensuelle' ? 'mois' : 'semaine';
  const lien = code => location.origin + location.pathname + '#/rejoindre?code=' + code;
  const qrSvg = texte => { try { const qr = window.qrcode(0, 'M'); qr.addData(texte); qr.make(); return qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); } catch (e) { return ''; } };
  const ok = m => UI.toast(m), ko = e => UI.toast(typeof e === 'string' ? e : erreur(e), true);
  const pluriel = (n, un, plu) => `${n} ${n > 1 ? plu : un}`;
  L.version = () => (APP.version ? APP.version() : Promise.resolve(0));

  // ---------------------------------------------------------------- ce que la page d'une tontine ajoute
  const CHOIX = [['cotisation_non_reconnue', 'Une cotisation que je ne reconnais pas'], ['retard', 'Un retard qui n’en est pas un'], ['tour', 'Un désaccord sur un tour'], ['regle', 'Une règle non respectée']];
  const annonces = (d, l9) => {
    const orga = l9.orga, ferme = l9.cloture.cloturee_at || d.tontine.statut === 'annulee';
    const liste = l9.annonces.map(a => `<div class="annonce" role="note">${PIN}<div><p>${esc(a.texte)}</p><small>${esc(a.auteur)} · ${esc(jourC(a.quand))}</small></div>${orga && !ferme ? `<button type="button" class="lien-petit" data-act="l9-annonce-retirer" data-id="${esc(a.id)}">Retirer</button>` : ''}</div>`).join('');
    const form = orga && !ferme && l9.annonces.length < 3 ? `<details class="plus-options"><summary>Épingler une annonce</summary><div class="f">${UI.champ({ id: 'annTexte', libelle: 'Votre annonce', type: 'zone', max: 300, requis: true, aide: 'Visible en tête de la tontine, 300 caractères au plus. Les membres sont prévenus.' })}
      <button class="btn btn-sec" data-act="l9-annonce">Épingler</button></div></details>` : '';
    return liste || form ? `<section class="annonces" aria-label="Annonces de l’organisateur">${liste}${form}</section>` : '';
  };
  const alerteOrga = (d, l9) => { const n = l9.cloture.ouverts; return l9.orga && n > 0 ? `<a class="avert avert-ko" href="#desaccords" data-act="l9-vers-desaccords"><b>${pluriel(n, 'désaccord à résoudre', 'désaccords à résoudre')}</b> : voir et répondre.</a>` : ''; };

  const invitations = (d, l9) => {
    if (!l9.orga || d.tontine.statut !== 'preparation') return '';
    const t = d.tontine, actifs = l9.invitations.filter(i => i.etat === 'ok'), autres = l9.invitations.filter(i => i.etat !== 'ok').slice(0, 3);
    const carte = i => { const u = lien(i.code), msg = `Rejoins ma tontine « ${t.nom} » sur Sousou : ${t.nb_membres} personnes, ${t.montant} € par ${rythme(t.periodicite)}. Ce lien est valable jusqu’au ${jourC(i.expire_at)} :\n${u}`;
      return `<div class="lien-carte"><div class="qr" role="img" aria-label="QR code de l’invitation, à montrer ou à scanner">${qrSvg(u)}</div>
        <div class="lien-infos"><b>Valable jusqu’au ${esc(jourLong(i.expire_at))}</b><small>${pluriel(i.usages, 'utilisation', 'utilisations')} sur ${i.max_usages}</small></div>
        <a class="btn btn-wa-sou btn-plein" target="_blank" rel="noopener" data-mesure="partage whatsapp lien" href="https://wa.me/?text=${encodeURIComponent(msg)}">Partager par WhatsApp</a>
        <div class="deux"><button class="btn btn-sec btn-s" data-act="copier" data-lien="${esc(u)}">Copier le lien</button><button class="btn btn-sec btn-s" data-act="l9-revoquer" data-id="${esc(i.id)}">Révoquer</button></div></div>`; };
    const mort = i => `<li><span>${esc(i.code)}</span>${UI.statut(i.etat === 'revoquee' ? 'annulee' : 'terminee', i.etat === 'revoquee' ? 'Révoqué' : i.etat === 'expiree' ? 'Expiré' : 'Épuisé')}</li>`;
    return `<section class="carte invit-zone"><h2>Inviter par lien ou QR code</h2><p class="petit muted" style="margin:0 0 10px">Un lien a une durée de vie et un nombre d’utilisations : il s’arrête tout seul. Vous pouvez le révoquer à tout moment.</p>
      ${actifs.length ? actifs.map(carte).join('') : '<div class="vide-mini"><b>Aucun lien actif</b><span>Créez-en un : il s’affiche avec son QR code.</span></div>'}
      <div class="f creer-lien"><div class="deux"><label>Valable
        <select class="champ" id="invJours" aria-label="Durée de validité"><option value="1">1 jour</option><option value="3">3 jours</option><option value="7" selected>7 jours</option><option value="14">14 jours</option><option value="30">30 jours</option></select></label>
        <label>Utilisations
        <select class="champ" id="invMax" aria-label="Nombre d’utilisations"><option value="1">1 personne</option><option value="5">5 personnes</option><option value="10" selected>10 personnes</option><option value="30">30 personnes</option><option value="100">100 personnes</option></select></label></div>
        <button class="btn btn-p btn-plein" data-act="l9-invitation">Créer un lien d’invitation</button></div>
      ${autres.length ? `<ul class="liens-passes" aria-label="Anciens liens">${autres.map(mort).join('')}</ul>` : ''}
      <details class="plus-options"><summary>Changer le code à dicter</summary><p class="petit muted">Si le code est connu de quelqu’un à qui vous ne le destiniez pas : l’ancien code ne marchera plus.</p><button class="btn btn-sec" data-act="l9-code">Changer le code</button></details></section>`;
  };

  const desaccords = (d, l9) => {
    const t = d.tontine, ferme = t.statut === 'annulee' || l9.cloture.cloturee_at, liste = l9.desaccords;
    const carte = x => `<li class="desacc ${x.statut}"><div class="desacc-t"><b>${esc(x.libelle)}</b>${x.statut === 'ouvert' ? UI.statut('contestee', 'En attente') : UI.statut('confirmee', 'Résolu')}</div>
      <p>${esc(x.texte)}</p><small class="muted">${esc(x.mien ? 'Vous' : x.auteur)} · ${esc(jourC(x.quand))}${x.membre ? ' · cotisation de ' + esc(x.membre) : ''}${x.tour ? ' · tour ' + x.tour : ''}</small>
      ${x.resolution ? `<p class="decision"><b>Décision de l’organisateur</b> : ${esc(x.resolution)}</p>` : ''}
      ${x.peut_resoudre ? `<button class="btn btn-p btn-s" data-act="l9-resoudre" data-id="${esc(x.id)}">Résoudre</button>` : ''}</li>`;
    return `<section class="carte desaccords" id="desaccords"><h2>Désaccords</h2>
      ${liste.length ? `<ul class="desacc-l">${liste.map(carte).join('')}</ul>` : '<p class="muted petit" style="margin:0 0 10px">Aucun désaccord pour l’instant. Si quelque chose ne va pas, dites-le ici : l’organisateur répond, et c’est gardé dans le journal.</p>'}
      ${ferme ? '' : '<button class="btn btn-sec btn-plein" data-act="l9-desaccord">Signaler un désaccord</button>'}
      <p class="petit muted" style="margin:8px 0 0">Seuls l’organisateur et les personnes concernées voient un désaccord. Il est aussi transmis à l’assistance d’ILO Tech. Sousou ne tranche pas : la décision est celle de l’organisateur.</p></section>`;
  };

  const rappels = (d, l9) => {
    if (d.tontine.statut !== 'preparation' && d.tontine.statut !== 'en_cours') return '';
    const r = l9.rappels;
    return `<section class="carte"><details class="plus-options"><summary>Mes rappels</summary><div class="f">
      <label>Avant l’échéance<select class="champ" id="rpAvant">${[[0, 'Aucun rappel'], [1, '1 jour avant'], [2, '2 jours avant'], [3, '3 jours avant'], [5, '5 jours avant'], [7, '7 jours avant']].map(([v, n]) => `<option value="${v}" ${v === r.avant ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="case-ok"><input type="checkbox" id="rpJour" ${r.jour ? 'checked' : ''}> <span>Un rappel le jour de l’échéance</span></label>
      <label class="case-ok"><input type="checkbox" id="rpApres" ${r.apres ? 'checked' : ''}> <span>Me prévenir si ma cotisation passe en retard</span></label>
      <button class="btn btn-sec" data-act="l9-rappels">Enregistrer mes rappels</button>
      <p class="petit muted" style="margin:0">Les rappels arrivent dans l’onglet Avis quand vous ouvrez Sousou. Ils ne sont pas envoyés par SMS ni par email.</p></div></details></section>`;
  };

  const transparence = (d, l9) => {
    const t = d.tontine; if (t.statut !== 'en_cours' && t.statut !== 'terminee') return '';
    const b = l9.transparence.total, ligne = x => `<li><span><b>Tour ${x.numero}</b> · ${esc(x.beneficiaire)}</span><span class="petit">attendu ${eur(x.attendu)} · déclaré ${eur(x.declare)} · confirmé ${eur(x.confirme)}${Number(x.conteste) > 0 ? ' · contesté ' + eur(x.conteste) : ''}</span></li>`;
    return `<section class="carte"><details class="plus-options"><summary>Transparence du groupe</summary>
      <div class="chiffres chiffres-3"><div class="chiffre"><span>Attendu</span><b>${eur(b.attendu)}</b></div><div class="chiffre"><span>Déclaré</span><b>${eur(b.declare)}</b></div><div class="chiffre"><span>Confirmé</span><b>${eur(b.confirme)}</b></div></div>
      ${Number(b.en_retard) > 0 || Number(b.conteste) > 0 ? `<p class="petit" style="margin:8px 0 0">${Number(b.en_retard) > 0 ? 'En retard : <b>' + eur(b.en_retard) + '</b>. ' : ''}${Number(b.conteste) > 0 ? 'Contesté : <b>' + eur(b.conteste) + '</b>.' : ''}</p>` : ''}
      <ul class="transp-l">${l9.transparence.tours.map(ligne).join('')}</ul>
      <p class="petit muted" style="margin:8px 0 0">Ce sont les montants que le groupe a annoncés : « déclaré » par celui qui verse, « confirmé » par celui qui reçoit. Sousou ne détient aucun fonds et ne vérifie pas les virements : une confirmation manuelle n’est pas une preuve bancaire.</p></details></section>`;
  };

  const cloture = (d, l9) => {
    const c = l9.cloture;
    if (c.cloturee_at) return `<section class="carte carte-cloture">${SHIELD}<div><b>Cycle clôturé le ${esc(jourLong(c.cloturee_at))}</b><br><span class="muted petit">La tontine est archivée dans votre <a href="#/historique">historique</a>.</span></div></section>`;
    if (!c.peut_cloturer) return '';
    return `<section class="carte carte-cloture"><h2>Clôturer le cycle</h2><p class="petit muted" style="margin:0 0 10px">Tous les tours sont versés. La clôture garde le bilan, retire les annonces et les liens d’invitation, et range la tontine dans l’historique. Elle ne peut pas être annulée.${c.ouverts > 0 ? ' <b>Résolvez d’abord les désaccords en attente.</b>' : ''}</p>
      <button class="btn btn-p btn-plein" data-act="l9-cloturer" ${c.ouverts > 0 ? 'disabled' : ''}>Clôturer et archiver</button></section>`;
  };

  // d : détail de la tontine, l9 : sou_detail9. haut = en tête de page, invit = sous le code (avant le démarrage), bas = en fin de page
  L.rendu = (d, l9) => {
    const ouvert = d.tontine.statut !== 'annulee';
    return { haut: annonces(d, l9) + alerteOrga(d, l9), invit: invitations(d, l9), bas: ouvert ? desaccords(d, l9) + rappels(d, l9) + transparence(d, l9) + cloture(d, l9) : '' };
  };

  // ---------------------------------------------------------------- actions (appelé par sousou.js avant ses propres actions ; renvoie true si l'action est la sienne)
  const feuilleDesaccord = (ctx, d, l9) => {
    const M = d.moi, t = d.tontine, orga = M.role === 'organisateur', tour = d.tours.find(x => x.statut === 'en_cours');
    const nom = id => (d.membres.find(m => m.id === id) || {}).prenom || 'Un membre';
    const cots = tour ? d.cotisations.filter(c => c.tour_id === tour.id && ['declaree', 'confirmee', 'en_retard'].includes(c.statut) && (c.membre === M.id || tour.beneficiaire === M.id || orga)) : [];
    const retards = cots.filter(c => c.statut === 'en_retard'), dispo = { cotisation_non_reconnue: cots.length > 0, retard: retards.length > 0, tour: d.tours.length > 0, regle: true };
    const opt = c => `<option value="${esc(c.id)}">${esc(nom(c.membre))} : ${eur(c.montant)}</option>`;
    const f = UI.feuille(`<form class="f" id="fDesacc"><fieldset class="choix-l"><legend>De quoi s’agit-il ?</legend>${CHOIX.map(([v, n], i) => `<label class="${dispo[v] ? '' : 'off'}"><input type="radio" name="type" value="${v}" ${dispo[v] ? '' : 'disabled'} ${i === (dispo.cotisation_non_reconnue ? 0 : 3) ? 'checked' : ''}> <span>${n}</span></label>`).join('')}</fieldset>
      <label id="blocCot">Quelle cotisation ?<select class="champ" name="cot"></select></label>
      <label id="blocTour">Quel tour ?<select class="champ" name="tour">${d.tours.map(x => `<option value="${esc(x.id)}">Tour ${x.numero} : ${esc(nom(x.beneficiaire))}</option>`).join('')}</select></label>
      ${UI.champ({ id: 'dsTexte', nom: 'texte', libelle: 'Expliquez en une ou deux phrases', type: 'zone', max: 500, requis: true, aide: 'Visible de l’organisateur et des personnes concernées.' })}
      <p class="petit muted" style="margin:0">La cotisation concernée passe au statut « Contestée » jusqu’à la décision de l’organisateur.</p>
      <button class="btn btn-p btn-plein" id="dsEnvoi">Envoyer</button></form>`, { titre: 'Signaler un désaccord' });
    const form = f.querySelector('#fDesacc'), cot = form.querySelector('[name=cot]');
    const maj = () => { const ty = form.querySelector('[name=type]:checked')?.value; cot.innerHTML = (ty === 'retard' ? retards : cots).map(opt).join('');
      form.querySelector('#blocCot').hidden = !(ty === 'cotisation_non_reconnue' || ty === 'retard'); form.querySelector('#blocTour').hidden = ty !== 'tour'; };
    form.addEventListener('change', ev => { if (ev.target.name === 'type') maj(); }); maj();   // seul un changement de sujet refait la liste (sinon la cotisation choisie serait perdue)
    form.addEventListener('submit', async ev => { ev.preventDefault(); const b = form.querySelector('#dsEnvoi'); b.disabled = true; const ty = form.querySelector('[name=type]:checked')?.value;
      try { await q(sb.rpc('sou_desaccord_signaler', { t_id: t.id, type_c: ty, texte_c: form.texte.value, cot_c: ty === 'cotisation_non_reconnue' || ty === 'retard' ? cot.value || null : null, tour_c: ty === 'tour' ? form.tour.value : null }));
        f.close(); ok('Désaccord envoyé : l’organisateur et les personnes concernées sont prévenus.'); await ctx.recharger(); } catch (e) { ko(e); b.disabled = false; } });
  };
  const feuilleResoudre = (ctx, l9, id) => {
    const x = l9.desaccords.find(y => y.id === id); if (!x) return;
    const f = UI.feuille(`<form class="f" id="fRes"><p class="petit muted" style="margin:0"><b>${esc(x.libelle)}</b> : ${esc(x.texte)}</p>
      ${x.cotisation_id ? `<fieldset class="choix-l"><legend>Statut final de la cotisation</legend>
        <label><input type="radio" name="issue" value="confirmee" checked> <span>Confirmée : le versement est bien arrivé</span></label>
        <label><input type="radio" name="issue" value="a_payer"> <span>À verser : il reste à faire</span></label>
        <label><input type="radio" name="issue" value="en_retard"> <span>En retard</span></label>
        <label><input type="radio" name="issue" value="${esc(x.avant || 'declaree')}"> <span>Revenir à l’état d’avant</span></label></fieldset>` : ''}
      ${UI.champ({ id: 'rsMotif', nom: 'motif', libelle: 'Motif de votre décision', type: 'zone', max: 500, requis: true, aide: 'Envoyé aux personnes concernées.' })}
      <button class="btn btn-p btn-plein" id="rsEnvoi">Enregistrer la décision</button></form>`, { titre: 'Résoudre le désaccord' });
    const form = f.querySelector('#fRes');
    form.addEventListener('submit', async ev => { ev.preventDefault(); const b = form.querySelector('#rsEnvoi'); b.disabled = true;
      try { await q(sb.rpc('sou_desaccord_resoudre', { d_id: id, motif_c: form.motif.value, issue_c: form.querySelector('[name=issue]:checked')?.value || null }));
        f.close(); ok('Décision enregistrée : les personnes concernées sont prévenues.'); await ctx.recharger(); } catch (e) { ko(e); b.disabled = false; } });
  };

  L.agir = async (e, ctx) => {
    const b = e.target.closest('[data-act^="l9-"]'); if (!b || !ctx.l9) return false;
    const act = b.dataset.act, t = ctx.d.tontine, id = b.dataset.id;
    if (act === 'l9-vers-desaccords') { e.preventDefault(); document.getElementById('desaccords')?.scrollIntoView({ block: 'start' }); return true; }
    if (act === 'l9-desaccord') { feuilleDesaccord(ctx, ctx.d, ctx.l9); return true; }
    if (act === 'l9-resoudre') { feuilleResoudre(ctx, ctx.l9, id); return true; }
    if (act === 'l9-revoquer' && !await UI.confirmer('Ce lien ne fonctionnera plus. Les personnes déjà entrées dans le groupe restent membres.', { oui: 'Révoquer le lien', non: 'Garder', danger: true })) return true;
    if (act === 'l9-cloturer' && !await UI.confirmer('Le bilan est gardé, les annonces et les liens sont retirés. Cette action ne peut pas être annulée.', { oui: 'Clôturer et archiver', non: 'Pas maintenant' })) return true;
    b.disabled = true;
    try {
      if (act === 'l9-annonce') { await q(sb.rpc('sou_annonce_publier', { t_id: t.id, texte_c: $('#annTexte').value })); ok('Annonce épinglée : les membres sont prévenus.'); }
      else if (act === 'l9-annonce-retirer') { await q(sb.rpc('sou_annonce_retirer', { a_id: id })); ok('Annonce retirée.'); }
      else if (act === 'l9-invitation') { await q(sb.rpc('sou_invitation_creer', { t_id: t.id, jours_c: Number($('#invJours').value), max_c: Number($('#invMax').value) })); ok('Lien créé : montrez le QR code ou partagez-le.'); }
      else if (act === 'l9-revoquer') { await q(sb.rpc('sou_invitation_revoquer', { inv_id: id })); ok('Lien révoqué.'); }
      else if (act === 'l9-code') { await q(sb.rpc('sou_code_renouveler', { t_id: t.id })); ok('Nouveau code : l’ancien ne fonctionne plus.'); }
      else if (act === 'l9-rappels') { await q(sb.rpc('sou_rappels_regler', { t_id: t.id, avant_c: Number($('#rpAvant').value), jour_c: $('#rpJour').checked, apres_c: $('#rpApres').checked })); ok('Rappels enregistrés.'); }
      else if (act === 'l9-cloturer') { await q(sb.rpc('sou_cloturer', { t_id: t.id })); ok('Cycle clôturé et archivé.'); }
      await ctx.recharger(true);
    } catch (err) { ko(err); b.disabled = false; }
    return true;
  };

  // ---------------------------------------------------------------- historique des tontines terminées
  L.lienHistorique = n => n ? `<p class="lien-histo"><a class="btn btn-sec btn-plein" href="#/historique">Historique des tontines terminées (${n})</a></p>` : '';
  APP.pages.historique = async () => {
    if (!exigeCompte()) return; attente();
    if (await L.version() < 9) return aller('#/');
    const h = await q(sb.rpc('sou_historique_tontines'));
    const bilan = x => x.bilan ? `<div class="chiffres chiffres-3"><div class="chiffre"><span>Attendu</span><b>${eur(x.bilan.attendu)}</b></div><div class="chiffre"><span>Déclaré</span><b>${eur(x.bilan.declare)}</b></div><div class="chiffre"><span>Confirmé</span><b>${eur(x.bilan.confirme)}</b></div></div>` : '';
    const carte = x => `<article class="carte histo-c">${UI.carte({ titre: x.nom, texte: `${eur(x.montant)} par ${rythme(x.periodicite)} · ${x.nb_membres} membres${x.statut === 'terminee' ? ` · vous avez versé ${eur(x.verse_par_moi)}, reçu ${eur(x.recu_par_moi)}` : ''}`, lien: '#/t/' + x.id, statut: x.cloturee ? 'archivee' : x.statut === 'annulee' ? 'annulee' : 'terminee' })}${bilan(x)}</article>`;
    vue(`<div class="wrap sou"><h1>Historique</h1><p class="muted petit">Vos tontines terminées, clôturées ou annulées. Les chiffres sont ceux que le groupe a déclarés et confirmés : Sousou ne détient aucun fonds.</p>
      ${h.length ? `<div class="liste-t">${h.map(carte).join('')}</div>` : UI.vide('Rien dans l’historique', 'Les tontines terminées ou annulées apparaîtront ici.', { texte: 'Mes tontines', lien: '#/' })}</div>`);
  };

  // ---------------------------------------------------------------- accueil sans compte : démonstration « Exemple » et confiance
  const DEMO = ['Kévin', 'Léa', 'Sam'];
  const demoHtml = e => {
    const n = e.filter(s => s === 'confirmee').length, fini = n === DEMO.length, tour = e.tour;
    const ligne = (nom, i) => { const s = e[i];
      return `<li><span class="pastille" aria-hidden="true">${esc(nom[0])}</span><span class="m-nom">${esc(nom)}<small>Verse 50 €</small></span>${UI.statut(s === 'a_payer' ? 'a_payer' : s)}
        ${s === 'a_payer' ? `<button class="btn btn-sec btn-s" data-demo="verse" data-i="${i}">J’ai versé</button>` : s === 'declaree' ? `<button class="btn btn-ok btn-s" data-demo="conf" data-i="${i}">Confirmer la réception</button>` : ''}</li>`; };
    return `<div class="demo-tete"><span class="exemple" aria-label="Exemple, données fictives">Exemple</span><b>Les cousins : 4 personnes, 50 € par mois</b></div>
      <p class="petit muted" style="margin:6px 0 10px">Tour ${tour} sur 4 : <b>${esc(tour === 1 ? 'Marie' : 'Kévin')}</b> reçoit la cagnotte de 200 €. Essayez : touchez les boutons, rien n’est enregistré.</p>
      <ul class="membres-l">${DEMO.map(ligne).join('')}</ul>
      ${fini ? `<p class="demo-fin"><b>Tout est confirmé.</b> ${tour === 1 ? 'Marie' : 'Kévin'} déclare avoir reçu 200 € : le tour suivant commence.<br><button class="btn btn-p btn-s" data-demo="suite">${tour === 1 ? 'Passer au tour 2' : 'Recommencer l’exemple'}</button></p>` : `<p class="petit muted" style="margin:10px 0 0">${n} versement${n > 1 ? 's' : ''} confirmé${n > 1 ? 's' : ''} sur ${DEMO.length}. L’argent passe directement entre les membres ; Sousou garde seulement la trace.</p>`}`;
  };
  L.visiteur = async () => {
    const page = document.querySelector('.wrap.sou'); if (!page) return;
    let v = 0; try { v = Number(await q(sb.rpc('sou_version'))) || 0; } catch (e) { v = 0; }
    if (v < 9 || !document.querySelector('.wrap.sou .hero-s')) return;   // le nouveau contenu reste caché tant que le lot 9 n'est pas installé
    const etat = Object.assign(['a_payer', 'a_payer', 'a_payer'], { tour: 1 });
    const bloc = document.createElement('div'); bloc.id = 'accueil9';
    bloc.innerHTML = `<section class="carte demo" aria-label="Démonstration"><h2>Essayez avec un exemple</h2><div id="demoZone">${demoHtml(etat)}</div></section>
      <section class="carte confiance"><h2>Confiance et limites</h2><div class="avert-sousou">${SHIELD}<p><b>Sousou ne garde pas l’argent.</b> Il passe directement entre les membres, par virement ou en main propre. Sousou n’a ni portefeuille, ni compte bancaire pour votre groupe.</p></div>
        <div class="deux-l"><div><h3>Ce que Sousou fait</h3><ul><li>Fixe l’ordre des tours, une seule fois.</li><li>Suit qui a déclaré et qui a confirmé.</li><li>Rappelle, garde le journal, permet de signaler un désaccord.</li></ul></div>
        <div><h3>Ce que Sousou ne fait pas</h3><ul><li>Ne garantit aucun paiement et ne récupère aucun impayé.</li><li>Ne vérifie pas les virements : une confirmation n’est pas une preuve bancaire.</li><li>Ne note pas les membres et ne place pas d’argent.</li></ul></div></div>
        <p class="petit muted" style="margin:10px 0 0">Une tontine repose sur la confiance : ne vous engagez qu’avec des personnes que vous connaissez. <a href="#/aide">Voir un exemple et les risques</a> · <a href="cgu.html">Conditions</a></p></section>`;
    const av = page.querySelector('.avert'); av ? page.insertBefore(bloc, av) : page.appendChild(bloc);
    const app = $('#app');
    app.onclick = ev => { const b = ev.target.closest('[data-demo]'); if (!b) return; const k = b.dataset.demo, i = Number(b.dataset.i);
      if (k === 'verse') etat[i] = 'declaree'; else if (k === 'conf') etat[i] = 'confirmee';
      else if (k === 'suite') { etat.fill('a_payer'); etat.tour = etat.tour === 1 ? 2 : 1; }
      const z = $('#demoZone'); if (z) z.innerHTML = demoHtml(etat); };
  };
})();
