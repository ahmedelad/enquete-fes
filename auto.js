// Envoi automatique : un instantané complet des réponses part à chaque étape et quand la page se ferme.
// Rien ne part avant l'accord (ok = 1). Chaque envoi remplace le précédent de la même personne : garder le plus grand envoi_no.
(() => {
  const P = new URLSearchParams(location.search), DEST = window.DEST || '/submission/essai';   // sans DEST : récepteur local
  const code = (P.has('essai') ? 'ESSAI-' : '') + crypto.randomUUID().slice(0, 13), PALIERS = [13, 16, 19, 22, 24];
  const CLE = P.has('essai') ? 'navigateur_essai' : 'navigateur';
  const navigateur = garder => {                             // même code à chaque visite depuis ce navigateur ; créé après l'accord, effacé si l'accord est retiré
    try {
      if (!garder) return localStorage.removeItem(CLE), '';
      if (!localStorage[CLE]) localStorage[CLE] = (P.has('essai') ? 'ESSAI-' : '') + crypto.randomUUID().slice(0, 13);
      return localStorage[CLE];
    } catch { return ''; }                                   // stockage bloqué (navigation privée) : code vide
  };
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
    mettre(d, 'code_personne', code); mettre(d, 'code_navigateur', navigateur(ok)); mettre(d, 'envoi_no', no + 1); mettre(d, 'etat', etat);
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
