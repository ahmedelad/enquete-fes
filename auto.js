// Envoi automatique : un instantané complet des réponses part à chaque étape et quand la page se ferme.
// Rien ne part avant l'accord (ok = 1). Chaque envoi remplace le précédent de la même personne : garder le plus grand envoi_no.
(() => {
  const P = new URLSearchParams(location.search), DEST = window.DEST || '/submission/essai';   // sans DEST : récepteur local
  const PALIERS = [13, 16, 19, 22, 24], CLE = P.has('essai') ? 'navigateur_essai' : 'navigateur';
  const CANAL = /^[a-z]{2,10}$/.test(P.get('c') || '') ? P.get('c') + '_' : '';   // ?c=univ : d'où vient le lien, le même pour tous ceux qui l'ont reçu par ce canal
  const tirer = () => (P.has('essai') ? 'ESSAI-' : CANAL) + crypto.randomUUID().slice(0, 13);
  let code = '', navigateur = '';
  const nommer = () => {                                     // au premier envoi, donc après l'accord : code gardé dans ce navigateur + numéro de la tentative
    try {
      navigateur = localStorage[CLE] ||= tirer();
      code = navigateur + '-' + (localStorage[CLE + '_n'] = +(localStorage[CLE + '_n'] || 0) + 1);
    } catch { navigateur = ''; code = tirer(); }             // stockage bloqué (navigation privée) : nom unique, sans lien entre les visites
  };
  const oublier = () => { navigateur = ''; try { localStorage.removeItem(CLE); localStorage.removeItem(CLE + '_n'); } catch {} };   // accord retiré
  let no = 0, dernier = '', envoye = false, fini = false, palier = 0;
  const lire = () => new DOMParser().parseFromString(form.getDataStr({ irrelevant: false }), 'text/xml');
  const mettre = (d, n, v) => { const e = d.querySelector(n); if (e) e.textContent = v; };
  const reponses = d => [...d.querySelectorAll('*')].filter(e => !e.children.length && /^q\d/.test(e.tagName) && e.textContent.trim());
  const envoyer = (etat, porter = f => navigator.sendBeacon(DEST, f)) => {
    if (!window.form || (fini && etat !== 'fini')) return;
    const d = lire(), ok = d.querySelector('ok')?.textContent === '1', q = reponses(d);
    if (!ok) { if (!envoye) return; q.forEach(e => e.textContent = ''); etat = 'retrait'; }   // accord retiré après un envoi
    const vu = etat + q.map(e => e.tagName + '=' + e.textContent).join('|'), cle = vu.replace(/^en_cours/, '');
    if (cle === dernier) return;
    if (!code) nommer(); if (!ok) oublier();
    mettre(d, 'code_personne', code); mettre(d, 'code_navigateur', navigateur); mettre(d, 'envoi_no', no + 1); mettre(d, 'etat', etat);
    mettre(d, 'derniere_question', ok ? Math.max(0, ...q.map(e => +e.tagName.match(/\d+/)[0])) : '');
    mettre(d, 'instanceID', 'uuid:' + crypto.randomUUID());
    const f = new FormData();
    f.append('xml_submission_file', new Blob([new XMLSerializer().serializeToString(d)], { type: 'text/xml' }), 'xml_submission_file');
    const parti = porter(f); if (parti) { no++; dernier = cle; envoye = true; }
    return parti;
  };
  window.envoyer = envoyer;
  addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && envoyer('en_cours'));
  addEventListener('pagehide', () => envoyer('en_cours'));
  document.addEventListener('pageflip', () => {              // au passage des étapes, au cas où le téléphone s'éteint
    if (!window.form) return;
    const d = lire(); document.querySelector('#envoyer').style.display = d.querySelector('ok')?.textContent === '1' ? '' : 'none';   // rien à envoyer sans accord
    const n = Math.max(0, ...reponses(d).map(e => +e.tagName.match(/\d+/)[0])), p = PALIERS.filter(x => n >= x).length;
    if (p > palier) { palier = p; envoyer('en_cours'); }
  });
  const bouton = document.querySelector('#envoyer'), etat = document.querySelector('#etat');
  bouton.onclick = async () => {
    if (!(await form.validate())) return;
    bouton.disabled = true; etat.textContent = '…';
    try {                                                    // échoue s'il n'y a pas de réseau ; la réponse du serveur n'est pas lisible d'ici
      await envoyer('fini', f => fetch(DEST, { method: 'POST', mode: 'no-cors', body: f })); fini = true;
      document.querySelector('.paper').innerHTML = '<p class="merci">Merci, vos réponses ont été envoyées.<br><span dir="rtl">شكراً، تم إرسال أجوبتك.</span></p>';
    } catch { dernier = ''; bouton.disabled = false; etat.innerHTML = 'Pas de connexion. Réessayez.<br><span dir="rtl">لا يوجد اتصال. حاول مرة أخرى.</span>'; }
  };
})();
