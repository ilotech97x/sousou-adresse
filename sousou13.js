/* Sousou, 13e lot (sousou13.sql) : « Un imprévu ? » (départ, exclusion, arrêt, pause, organisateur, tour reculé) avec vote du groupe, impayés inscrits,
   personne de confiance, et « Mes comptes » (#/dettes) : qui doit combien à qui, et quand. Caché tant que sou_version() < 13.
   Tous les montants, dates et règles viennent de la base. Seul nom global ajouté : APP.l13. */
(() => {
  'use strict';
  const L = APP.l13 = {};
  L.actif = uneFois(() => q(sb.rpc('sou_version')).then(v => Number(v) >= 13), false);
  const court = d => fmt(String(d).length > 10 ? d : d + 'T12:00:00', { day: 'numeric', month: 'long' }), long = d => fmt(String(d).length > 10 ? d : d + 'T12:00:00', { day: 'numeric', month: 'long', year: 'numeric' });
  const ibanLisible = i => String(i || '').replace(/(.{4})(?=.)/g, '$1 ');
  const ok = m => UI.toast(m), ko = e => UI.toast(typeof e === 'string' ? e : erreur(e), true);
  const comptes = l => !l || !l.length ? '<p class="petit" style="margin:0">Tout le monde est quitte : personne ne doit rien à personne.</p>'
    : `<ul class="cpt-sim">${l.map(x => `<li class="${x.moi ? 'moi' : ''}"><span>${esc(x.de)} rend à ${esc(x.vers)}</span><b>${eur(x.montant)}</b><small>${x.fois > 1 ? `en ${x.fois} fois, à partir du ` : 'le '}${esc(long(x.du_le))}</small></li>`).join('')}</ul>`;

  // ---------------------------------------------------------------- page d'une tontine
  const vote = x => {
    const agir = x.je_vote && x.mon_vote === null ? `<div class="deux"><button class="btn btn-p" data-act="l13-vote" data-oui="1" data-id="${esc(x.id)}">Oui</button><button class="btn btn-sec" data-act="l13-vote" data-id="${esc(x.id)}">Non</button></div>`
      : `<p class="petit" style="margin:0"><b>${x.je_vote ? 'Votre réponse est enregistrée.' : 'Vous ne votez pas : la décision revient aux autres membres.'}</b></p>`;
    return `<section class="carte carte-vote" id="vote"><h2>Le groupe vote : ${esc(x.libelle)}</h2>
      ${x.motif ? `<p style="margin:0 0 8px">« ${esc(x.motif)} » <span class="muted petit">${esc(x.mien ? 'Vous' : x.demandeur)}</span></p>` : `<p class="muted petit" style="margin:0 0 8px">Proposé par ${esc(x.mien ? 'vous' : x.demandeur)}.</p>`}
      ${x.comptes ? `<details class="plus-options" open><summary>Si le oui l’emporte, qui rend quoi</summary>${comptes(x.comptes)}</details>` : ''}
      <p class="petit" style="margin:8px 0"><b>${x.oui} oui</b> sur ${x.besoin} nécessaires${x.non ? `, ${x.non} non` : ''}. Réponse avant le ${esc(court(x.expire_at))}.</p>${agir}
      ${x.mien ? `<button type="button" class="lien-petit" data-act="l13-retirer" data-id="${esc(x.id)}">Retirer ma proposition</button>` : ''}</section>`;
  };
  L.rendu = (d, x) => {
    const t = d.tontine, autres = d.membres.filter(m => m.id !== d.moi.id), haut = [], bas = [];
    if (x.decision) haut.push(vote(x.decision));
    x.confiance_de.filter(c => !c.accepte).forEach(c => haut.push(`<section class="carte"><p style="margin:0 0 10px"><b>${esc(c.prenom)} vous choisit comme personne de confiance.</b> En cas d’impayé, vous êtes prévenu(e) pour l’appeler. Vous n’avez rien à payer à sa place.</p>
      <div class="deux"><button class="btn btn-p" data-act="l13-confiance-oui" data-id="${esc(c.id)}">D’accord</button><button class="btn btn-sec" data-act="l13-confiance-non" data-id="${esc(c.id)}">Non merci</button></div></section>`));
    if (x.impayables && x.impayables.length) haut.push(`<section class="carte" id="impayes"><h2>Le délai est passé</h2><p class="petit muted" style="margin:0 0 8px">Inscrivez l’impayé : la somme reste due à la personne qui reçoit, et la tontine peut continuer.</p>
      ${x.impayables.map(c => `<button class="btn btn-sec btn-plein" style="margin-top:8px" data-act="l13-impaye" data-id="${esc(c.id)}" data-nom="${esc(c.prenom)}">${esc(c.prenom)} n’a pas versé ${eur(c.montant)}</button>`).join('')}</section>`);
    if (x.recus_par_orga) haut.push(`<section class="carte"><p style="margin:0 0 10px"><b>Tout est réglé, mais la personne qui reçoit ne répond pas.</b> Assurez-vous qu’elle a bien eu l’argent, puis passez au tour suivant.</p><button class="btn btn-p btn-plein" data-act="l13-avancer" data-id="${esc(x.recus_par_orga)}">Elle a reçu la cagnotte : tour suivant</button></section>`);
    if (x.mes_dettes) haut.push(`<a class="faire" href="#/dettes"><span><b>Mes comptes</b><small>${x.mes_dettes} somme${x.mes_dettes > 1 ? 's' : ''} à régler entre membres</small></span><span aria-hidden="true">›</span></a>`);
    if (t.statut === 'en_cours' && autres.length) bas.push(`<section class="carte" id="imprevus"><h2>Un imprévu ?</h2><p class="petit muted" style="margin:0 0 10px">Le groupe décide par un vote. Vous voyez les comptes avant de proposer.</p>
      <div class="impr">${[['partir', 'Je dois partir'], ['pause', 'Demander une pause'], ['organisateur', 'Changer d’organisateur'], ...(x.reculables.length ? [['reculer', 'Reculer le tour d’un membre qui n’a pas payé']] : []), ['sortie', 'Faire sortir un membre'], ['arret', 'Arrêter la tontine']]
        .map(([k, n]) => `<button type="button" data-act="l13-imprevu" data-id="${k}" ${x.decision ? 'disabled' : ''}>${n}<span aria-hidden="true">›</span></button>`).join('')}</div>${x.decision ? '<p class="petit muted" style="margin:8px 0 0">Un vote est déjà en cours : attendez son résultat.</p>' : ''}</section>`);
    if ((t.statut === 'en_cours' || t.statut === 'preparation') && autres.length) bas.push(`<section class="carte"><details class="plus-options"><summary>Ma personne de confiance${x.confiance ? ' : ' + esc(x.confiance.prenom) + (x.confiance.accepte ? '' : ' (en attente)') : ''}</summary>
      <p class="petit muted">Un membre du groupe prévenu si vous ne pouvez pas payer. Ce n’est pas une caution : cette personne ne doit rien à votre place.</p>
      <div class="f"><label>Qui ?<select class="champ" id="confQui">${autres.map(m => `<option value="${esc(m.id)}" ${x.confiance?.id === m.id ? 'selected' : ''}>${esc(m.prenom)}</option>`).join('')}</select></label><button class="btn btn-sec" data-act="l13-confiance">Demander</button>
      ${x.confiance ? '<button type="button" class="lien-petit" data-act="l13-confiance-retirer">Ne plus avoir de personne de confiance</button>' : ''}</div></details></section>`);
    if (x.groupe && x.groupe.length) bas.push(`<section class="carte"><details class="plus-options"><summary>Sommes à régler dans le groupe (${x.groupe.length})</summary><ul class="cpt-sim">${x.groupe.map(g => `<li><span>${esc(g.de)} doit à ${esc(g.vers)}</span><b>${eur(g.montant)}</b><small>${g.retard ? 'en retard depuis le ' : 'le '}${esc(long(g.du_le))}</small></li>`).join('')}</ul></details></section>`);
    return { haut: haut.join(''), bas: bas.join('') };
  };

  // une feuille par imprévu : explication simple, comptes calculés par la base, puis la proposition
  const TXT = {
    partir: ['Je dois partir', 'Le groupe vote, à la majorité. Si c’est oui, les comptes se font comme si vous n’aviez jamais participé : chacun rend ce qu’il a reçu de l’autre, à la date déjà prévue.', 'Demander à partir'],
    sortie: ['Faire sortir un membre', 'Il faut le oui des deux tiers des autres membres. Les comptes se font comme si la personne n’avait jamais participé : chacun rend ce qu’il a reçu de l’autre.', 'Proposer sa sortie'],
    arret: ['Arrêter la tontine', 'Il faut le oui des deux tiers du groupe. Ceux qui ont déjà reçu rendent aux autres ce qu’ils ont touché en plus, aux dates déjà prévues.', 'Proposer l’arrêt'],
    pause: ['Demander une pause', 'Toutes les dates sont repoussées d’une échéance, pour tout le monde. Il faut la majorité du groupe. Trois pauses au plus par tontine.', 'Proposer la pause'],
    organisateur: ['Changer d’organisateur', 'Vous pouvez vous proposer, ou proposer quelqu’un d’autre, qui devra dire oui. Il faut la majorité. L’organisateur actuel ne vote pas.', 'Proposer'],
    reculer: ['Reculer un tour', 'Le membre qui a un impayé recevra en dernier, et les autres avancent. Il faut la majorité des autres membres.', 'Proposer']
  };
  const feuille = async (k, ctx) => {
    const { d, l13: x } = ctx, t = d.tontine, moiId = d.moi.id, type = k === 'partir' ? 'sortie' : k, [titre, texte, bouton] = TXT[k];
    const orgaActuel = t.organisateur, choix = k === 'sortie' ? d.membres.filter(m => m.id !== moiId && m.id !== orgaActuel) : k === 'organisateur' ? d.membres.filter(m => m.id !== orgaActuel) : k === 'reculer' ? d.membres.filter(m => x.reculables.includes(m.id)) : null;
    if (k === 'partir' && orgaActuel === moiId) { UI.feuille(`<p>Vous êtes l’organisateur. Le groupe désigne d’abord quelqu’un pour vous remplacer : touchez « Changer d’organisateur », puis revenez ici.</p>`, { titre }); return; }
    if (choix && !choix.length) return ko('Aucun membre ne peut être choisi pour cela.');
    const motif = k === 'sortie' || k === 'arret';
    const f = UI.feuille(`<form class="f" id="fImpr"><p style="margin:0">${texte}</p>
      ${k === 'partir' && ctx.remplacable ? '<p class="petit muted" style="margin:0">Autre solution : quelqu’un reprend votre place. Voyez « Je dois partir : être remplacé(e) » sur la page.</p>' : ''}
      ${choix ? `<label>Qui ?<select class="champ" name="qui">${choix.map(m => `<option value="${esc(m.id)}">${esc(m.id === moiId ? 'Moi' : m.prenom)}</option>`).join('')}</select></label>` : ''}
      ${type === 'sortie' || type === 'arret' ? '<div id="simul" aria-live="polite"><p class="petit muted" style="margin:0">Calcul des comptes…</p></div>' : ''}
      ${UI.champ({ id: 'imMotif', nom: 'motif', libelle: motif ? 'Pourquoi ? Le groupe lira ce texte' : 'Un mot pour le groupe', type: 'zone', max: 300, requis: motif })}
      <button class="btn btn-p btn-plein">${bouton}</button></form>`, { titre });
    const form = f.querySelector('#fImpr'), sim = form.querySelector('#simul');
    const calcul = async () => { if (!sim) return; const u = k === 'arret' ? null : k === 'partir' ? moiId : form.qui.value;
      try { const l = await q(sb.rpc('sou_simuler', { t_id: t.id, u })); sim.innerHTML = `<b>Qui rend quoi</b>${comptes(l)}`; } catch (e) { sim.innerHTML = `<p class="petit">${esc(erreur(e))}</p>`; } };
    calcul(); if (choix) form.qui.addEventListener('change', calcul);
    form.addEventListener('submit', async ev => { ev.preventDefault(); const b = form.querySelector('button.btn-p'); b.disabled = true;
      try { await q(sb.rpc('sou_decision_proposer', { t_id: t.id, type_c: type, cible_c: k === 'partir' ? moiId : choix ? form.qui.value : null, motif_c: form.motif.value || null })); f.close(); ok('Vote lancé : le groupe est prévenu.'); await ctx.recharger(); window.scrollTo(0, 0); }
      catch (e) { ko(e); b.disabled = false; } });
  };
  // renvoie toujours vrai : seules les actions l13-… arrivent ici
  L.agir = async (e, ctx) => {
    const b = e.target.closest('[data-act^="l13-"]'); if (!b || b.disabled) return;
    const act = b.dataset.act.slice(4), id = b.dataset.id, t = ctx.d.tontine, c = ctx.l13.decision;
    if (act === 'imprevu') return feuille(id, ctx);
    if (act === 'vote' && b.dataset.oui && (c?.type === 'sortie' || c?.type === 'arret') && !await UI.confirmer(`Vous votez oui : ${c.libelle}. Dès qu’il y a assez de oui, la décision s’applique et ne s’annule plus.`, { oui: 'Je vote oui', non: 'Revenir' })) return;
    if (act === 'impaye' && !await UI.confirmer(`${b.dataset.nom} sera prévenu(e) et devra cette somme à la personne qui reçoit.`, { oui: 'Inscrire l’impayé', non: 'Attendre encore' })) return;
    if (act === 'avancer' && !await UI.confirmer('La personne a bien reçu l’argent ? Elle sera prévenue que vous l’avez noté.', { oui: 'Oui, tour suivant', non: 'Pas encore' })) return;
    b.disabled = true;
    try {
      let m = 'C’est noté.';
      if (act === 'vote') { await q(sb.rpc('sou_decision_voter', { d_id: id, oui_c: !!b.dataset.oui })); m = 'Votre vote est enregistré.'; }
      else if (act === 'retirer') { await q(sb.rpc('sou_decision_annuler', { d_id: id })); m = 'Proposition retirée.'; }
      else if (act === 'impaye') { await q(sb.rpc('sou_impaye_inscrire', { c_id: id })); m = 'Impayé inscrit : la tontine peut continuer.'; }
      else if (act === 'avancer') await q(sb.rpc('sou_declarer_versement', { tour_c: id }));
      else if (act === 'confiance') { await q(sb.rpc('sou_garant_demander', { t_id: t.id, garant_c: $('#confQui').value })); m = 'Demande envoyée.'; }
      else if (act === 'confiance-retirer') await q(sb.rpc('sou_garant_demander', { t_id: t.id, garant_c: null }));
      else if (act === 'confiance-oui' || act === 'confiance-non') await q(sb.rpc('sou_garant_repondre', { t_id: t.id, membre_c: id, oui_c: act === 'confiance-oui' }));
      ok(m); await ctx.recharger();
    } catch (err) { ko(err); b.disabled = false; }
  };

  // ---------------------------------------------------------------- accueil : ce qui reste à régler entre membres, et le vrai nombre de tours
  L.accueil = async () => {
    if (!await L.actif()) return { faire: [], tours: {} };
    const r = await q(sb.rpc('sou_mes_dettes')).catch(() => null); if (!r) return { faire: [], tours: {} };
    const o = r.dettes.filter(x => x.statut === 'ouverte' || x.statut === 'declaree'), dois = o.filter(x => x.je_dois && x.statut === 'ouverte'), conf = o.filter(x => !x.je_dois && x.statut === 'declaree'), att = o.length - dois.length - conf.length, faire = [];
    const lien = (t, s, c = '') => `<a class="faire ${c}" href="#/dettes"><span>${t}<small>${s}</small></span><span aria-hidden="true">›</span></a>`;
    if (dois.length) faire.push(lien(`Vous devez ${eur(dois.reduce((s, x) => s + Number(x.montant), 0))} à des membres`, dois[0].jours < 0 ? 'Une date est dépassée' : 'Prochaine date : ' + esc(court(dois[0].du_le)), dois[0].jours < 0 ? 'ko' : ''));
    if (conf.length) faire.push(lien(`${conf.length} remboursement${conf.length > 1 ? 's' : ''} à confirmer`, 'Avez-vous reçu l’argent ?'));
    if (!faire.length && att) faire.push(lien('Mes comptes entre membres', `${att} somme${att > 1 ? 's' : ''} en attente`));
    return { faire, tours: r.tours };
  };

  // ---------------------------------------------------------------- « Mes comptes »
  const ORIGINE = { impaye: 'Cotisation impayée', sortie: 'Départ d’un membre', arret: 'Arrêt de la tontine' };
  APP.pages.dettes = async () => {
    if (!moi) return aller('#/connexion?retour=' + encodeURIComponent('#/dettes'));
    attente(); if (!await L.actif()) return aller('#/');
    const { dettes } = await q(sb.rpc('sou_mes_dettes')), enC = dettes.filter(x => x.statut === 'ouverte' || x.statut === 'declaree'), finies = dettes.filter(x => !enC.includes(x));
    const carte = x => { const retard = x.jours < 0 && x.statut === 'ouverte', v = x.verser, copie = (n, val, brut) => `<div class="verser-l"><span>${n}</span><b>${esc(val)}</b><button type="button" class="btn btn-sec btn-s" data-copie="${esc(brut)}" aria-label="Copier : ${n}">Copier</button></div>`;
      return `<article class="carte dette ${retard ? 'ko' : ''}"><div class="dette-t"><div><b>${x.je_dois ? 'À ' + esc(x.avec) : 'De ' + esc(x.avec)}</b><small>${x.membre ? `<a href="#/t/${esc(x.tontine_id)}">${esc(x.tontine)}</a>` : esc(x.tontine)} · ${ORIGINE[x.origine]}</small></div><strong>${eur(x.montant)}</strong></div>
        <p class="petit" style="margin:6px 0 10px">${x.statut === 'declaree' ? (x.je_dois ? 'Vous avez déclaré le versement : en attente de confirmation.' : `${esc(x.avec)} dit avoir versé cette somme.`) : `${retard ? '<b>Date dépassée</b> : ' : 'Pour le '}${esc(long(x.du_le))}`}</p>
        ${x.je_dois ? (x.statut === 'ouverte' ? `${v && (v.iban || v.telephone) ? `<details class="plus-options verser"><summary>Voir comment verser</summary><div class="verser-z">${v.iban ? copie('Titulaire', v.titulaire, v.titulaire) + copie('IBAN', ibanLisible(v.iban), v.iban) : ''}${v.telephone ? copie('Téléphone', v.telephone, v.telephone) : ''}<p class="petit muted" style="margin:0">Coordonnées non vérifiées par Sousou. Un doute ? Appelez avant de verser.</p></div></details>` : ''}<button class="btn btn-p btn-plein" data-d="declarer" data-id="${esc(x.id)}">J’ai versé ${eur(x.montant)}</button>` : '')
          : x.statut === 'declaree' ? `<div class="deux"><button class="btn btn-p" data-d="confirmer" data-id="${esc(x.id)}">J’ai bien reçu</button><button class="btn btn-sec" data-d="refuser" data-id="${esc(x.id)}">Pas reçu</button></div>`
          : `<button class="btn btn-sec btn-plein" data-d="confirmer" data-id="${esc(x.id)}">J’ai reçu cet argent</button><details class="plus-options"><summary>Étaler ou renoncer</summary><div class="f"><label>Accepter plusieurs versements, un par mois<select class="champ" name="fois">${[2, 3, 4, 6, 10, 12].filter(n => x.montant / n >= 5).map(n => `<option value="${n}">${n} fois ${eur(Math.floor(x.montant / n * 100) / 100)} environ</option>`).join('') || '<option value="">Somme trop petite</option>'}</select></label>
            <button class="btn btn-sec" data-d="etaler" data-id="${esc(x.id)}" ${x.montant < 10 ? 'disabled' : ''}>Étaler</button><button type="button" class="lien-petit" data-d="renoncer" data-id="${esc(x.id)}">Renoncer à cette somme</button></div></details>`}</article>`; };
    const bloc = (titre, l) => l.length ? `<section><h2>${titre} : ${eur(l.reduce((s, x) => s + Number(x.montant), 0))}</h2><div class="liste-t">${l.map(carte).join('')}</div></section>` : '';
    vue(`<div class="wrap sou" id="mesComptes"><h1>Mes comptes</h1><p class="muted" style="margin:0">Ce qui reste à régler entre membres après un impayé, un départ ou un arrêt. L’argent passe directement entre vous, jamais par Sousou.</p>
      ${enC.length ? bloc('Je dois', enC.filter(x => x.je_dois)) + bloc('On me doit', enC.filter(x => !x.je_dois)) : UI.vide('Vous êtes à jour', 'Vous ne devez rien, et personne ne vous doit rien.', { texte: 'Mes tontines', lien: '#/' })}
      ${finies.length ? `<details class="plus-options"><summary>Réglées cette année (${finies.length})</summary><ul class="cpt-sim">${finies.map(x => `<li><span>${x.je_dois ? 'À' : 'De'} ${esc(x.avec)}, ${esc(x.tontine)}</span><b>${eur(x.montant)}</b><small>${x.statut === 'abandonnee' ? 'abandonnée' : 'réglée'}</small></li>`).join('')}</ul></details>` : ''}
      <p class="petit muted">Une somme n’est pas payée ? Parlez-en d’abord. Sousou garde les preuves mais ne peut obliger personne à payer. <a href="#/aide">Vos recours</a></p></div>`);
    $('#app').onclick = async ev => {
      const cp = ev.target.closest('[data-copie]'); if (cp) { try { await navigator.clipboard.writeText(cp.dataset.copie); ok('Copié.'); } catch (e) { ok(cp.dataset.copie); } return; }
      const b = ev.target.closest('[data-d]'); if (!b || b.disabled) return; const a = b.dataset.d, n = a === 'etaler' ? Number(b.closest('.f').querySelector('[name=fois]').value) : null;
      if (a === 'renoncer' && !await UI.confirmer('Cette somme ne vous sera plus due. Ce choix est définitif.', { oui: 'Renoncer', non: 'Garder', danger: true })) return;
      if (a === 'confirmer' && b.classList.contains('btn-sec') && !await UI.confirmer('Vous avez vraiment reçu cet argent ? La somme sera notée comme réglée.', { oui: 'Oui, reçu', non: 'Pas encore' })) return;
      b.disabled = true;
      try { await q(sb.rpc('sou_dette_agir', { d_id: b.dataset.id, action: a, n })); ok({ declarer: 'C’est noté : la personne va confirmer.', confirmer: 'Réglé. Merci !', refuser: 'La personne est prévenue.', etaler: 'Versements étalés.', renoncer: 'C’est noté.' }[a]); await APP.pages.dettes(); }
      catch (e) { ko(e); b.disabled = false; }
    };
  };
  L.donnees = async j => (await L.actif()) ? Object.assign(j, await q(sb.rpc('sou_mes_donnees13')).catch(() => ({}))) : j;
  L.aide = async () => { const c = [...document.querySelectorAll('#app .carte')].find(x => /Les règles/.test(x.querySelector('h2')?.textContent)); if (!c || !await L.actif() || document.getElementById('aide13')) return;
    c.insertAdjacentHTML('afterend', `<section class="carte" id="aide13"><h2>Si quelque chose se passe mal</h2>
      <h3>Quelqu’un veut partir</h3><p>Quelqu’un reprend sa place, ou le groupe vote son départ. Chacun rend alors ce qu’il a reçu de l’autre, à la date déjà prévue. Une personne partie après avoir reçu la cagnotte doit toujours le reste.</p>
      <h3>Quelqu’un ne paie plus</h3><p>Après quelques jours, l’impayé est inscrit et la somme reste due. La tontine continue. Le groupe peut reculer son tour ou voter sa sortie.</p>
      <h3>Maladie, décès, coup dur</h3><p>Le groupe peut voter une pause, trouver un remplaçant ou voter une sortie. L’argent dû à une personne décédée revient à sa succession : écrivez à l’assistance.</p>
      <h3>L’organisateur ne répond plus</h3><p>Un membre se propose et le groupe vote. L’organisateur absent ne peut pas bloquer.</p>
      <h3>Le groupe veut arrêter</h3><p>Les deux tiers doivent dire oui. Sousou calcule qui rend quoi : chacun finit avec ce qu’il a versé.</p>
      <h3>Vos recours</h3><p>Gardez l’engagement signé, le récapitulatif et vos preuves de virement. Écrivez d’abord à la personne, puis demandez l’aide gratuite d’un conciliateur de justice. En dernier recours, un juge peut trancher.</p></section>`); };
})();
