<!-- Carte « Bandeau d'information » : le message affiché en haut des boutiques clients (Casino, L'Escale).
     Même fonctionnement que initInfoClients() de info-boutique.js (qui reste utilisé par les autres pages) ;
     les styles .info-admin viennent de info-boutique.js. -->
<script setup>
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref, onMounted } from 'vue';
import { db, dateLocale } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';

const NOMS = { casino: 'Casino', escale: "L'Escale" };
const TYPES = ['info', 'ouvert', 'ferme'];
// Un bandeau est visible s'il est actif, a un message, et n'est pas dépassé
const visible = (r) => r && r.actif && (r.message || '').trim() && (!r.jusqu_au || r.jusqu_au >= dateLocale());

const pret = ref(false);
const lignes = ref({});           // ligne de infos_boutique par boutique
const message = ref('');
const type = ref('info');
const cible = ref('tous');
const fin = ref('');
const retour = ref({ texte: '', couleur: '', publie: false });

onMounted(async () => {
  const { data } = await db().from('infos_boutique').select('*');
  (data || []).forEach(r => { lignes.value[r.boutique] = r; });
  const l = lignes.value;
  // On part du bandeau affiché (sinon du dernier enregistré)
  const modele = [l.casino, l.escale].find(visible) || l.casino || l.escale || { message: '', type: 'info', jusqu_au: null };
  type.value = TYPES.includes(modele.type) ? modele.type : 'info';
  message.value = modele.message || '';
  fin.value = modele.jusqu_au || '';
  pret.value = true;
});

const enregistrer = unSeulAppui(async function(actif) {
  const texte = message.value.trim();
  if (actif && !texte) { retour.value = { texte: "Écris un message d'abord.", couleur: '#B00020', publie: false }; return; }
  const boutiques = cible.value === 'tous' ? Object.keys(NOMS) : [cible.value];
  const jusqu_au = fin.value || null;
  const rows = boutiques.map(boutique => ({ boutique, message: texte, type: type.value, actif, jusqu_au, updated_at: new Date().toISOString() }));
  const { error } = await db().from('infos_boutique').upsert(rows, { onConflict: 'boutique' });
  if (error) { retour.value = { texte: 'Erreur : ' + error.message, couleur: '#B00020', publie: false }; return; }
  rows.forEach(r => { lignes.value[r.boutique] = r; });
  const qui = cible.value === 'tous' ? 'chez tous tes clients' : 'chez ' + NOMS[cible.value];
  retour.value = actif ? { texte: ' Publié ' + qui, couleur: '#2E7D32', publie: true } : { texte: 'Bandeau retiré ' + qui, couleur: '#2E7D32', publie: false };
});
</script>

<template>
  <div v-if="pret" class="card info-admin">
    <h2>Bandeau d'information</h2>
    <p class="etat">
      <template v-for="(nom, k, i) in NOMS" :key="k"><br v-if="i">{{ nom }} : {{ visible(lignes[k]) ? 'affiché' : 'non affiché' }}</template>
    </p>
    <label style="margin-top:0">Pour qui ?</label>
    <div class="rang">
      <button type="button" class="cible" :class="{ sel: cible === 'tous' }" @click="cible = 'tous'"><Icone e="👥" /> Tous</button>
      <button type="button" class="cible" :class="{ sel: cible === 'casino' }" @click="cible = 'casino'">Casino</button>
      <button type="button" class="cible" :class="{ sel: cible === 'escale' }" @click="cible = 'escale'">L'Escale</button>
    </div>
    <textarea v-model="message" placeholder="Ex : Exceptionnellement ouvert dimanche 14 décembre, commande possible jusqu'à vendredi."></textarea>
    <div class="rang">
      <button type="button" class="type" :class="{ sel: type === 'info' }" @click="type = 'info'"><Icone e="ℹ️" /> Information</button>
      <button type="button" class="type" :class="{ sel: type === 'ouvert' }" @click="type = 'ouvert'"><Icone e="✅" /> Ouvert</button>
      <button type="button" class="type" :class="{ sel: type === 'ferme' }" @click="type = 'ferme'">Fermé</button>
    </div>
    <label>Afficher jusqu'au (facultatif)</label>
    <input v-model="fin" type="date">
    <div class="boutons">
      <button type="button" class="ret" @click="enregistrer(false)">Retirer</button>
      <button type="button" class="pub" @click="enregistrer(true)">Publier</button>
    </div>
    <p style="text-align:center;font-weight:600;margin:10px 0 0;min-height:20px;" :style="{ color: retour.couleur }"><Icone v-if="retour.publie" e="✅" />{{ retour.texte }}</p>
  </div>
</template>

<style>
/* Formulaire d'information pour les boutiques clients */
.info-admin .etat{line-height:1.6;}
.info-admin textarea{width:100%;min-height:76px;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:16px;font-family:inherit;box-sizing:border-box;}
.info-admin .rang{display:flex;gap:8px;margin:10px 0;flex-wrap:wrap;}
.info-admin .rang button.cible,.info-admin .rang button.type{flex:1;min-width:90px;border:2px solid var(--bordure, #ddd);background:var(--surface, #fff);border-radius:10px;padding:10px 6px;font-size:14px;font-weight:600;cursor:pointer;}
.info-admin .rang button.cible.sel,.info-admin .rang button.type.sel{border-color:#D81B7B;background:var(--rose-clair, #FBE4F0);}
.info-admin label{display:block;font-size:13px;opacity:.7;margin:10px 0 4px;}
.info-admin input[type=date]{width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:16px;box-sizing:border-box;}
.info-admin .boutons{display:flex;gap:8px;margin-top:12px;}
.info-admin .boutons button{flex:1;border:none;border-radius:12px;padding:14px;font-size:16px;font-weight:700;cursor:pointer;}
.info-admin .pub{background:#D81B7B;color:#fff;} .info-admin .ret{background:var(--surface-2, #eee);color:var(--texte, #2A1D18);}
.info-admin .etat{margin:0 0 10px;font-size:14px;font-weight:600;}
/* Case date dans la police par défaut du navigateur, comme avant (base.css lui donne la police du site) */
.info-admin input[type=date] { font-family: revert; }
</style>
