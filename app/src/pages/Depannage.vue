<!-- Dépannage : un onglet par société de dépannage (numéro à toucher pour appeler) et la fiche de chaque machine -->
<script setup>
import { ref, computed } from 'vue';
import Icone from '@/components/Icone.vue';

// Pour ajouter une machine : une entrée dans « machines » (photos dans le dossier depannage/)
const SOCIETES = [
  {
    nom: 'PANIFOUR', tel: '01 60 86 41 00',
    machines: [
      {
        nom: 'Diviseuse', marque: 'Marchand (groupe Bongard)', modele: 'Mercure 3 20 DIV. ADATT. 400/3/50',
        photos: ['depannage/diviseuse.jpg', 'depannage/diviseuse-plaque.jpg'],
        infos: [
          ['Numéro de série', '9300000000008538'],
          ['Fabriquée en', 'octobre 2013'],
          ['Électricité', '400 V tri + terre, 50 Hz'],
          ['Puissance', '1,6 kW (3,50 A)'],
          ['Poids', '200 kg']
        ]
      },
      {
        nom: 'Façonneuse', marque: 'Bongard', modele: 'Major Manu Evo wool 400/3/50', paysage: true,
        photos: ['depannage/faconneuse.jpg', 'depannage/faconneuse-plaque.jpg'],
        infos: [
          ['Numéro de série', '9300000000068439'],
          ['Fabriquée en', 'juillet 2018 (Italie)'],
          ['Électricité', '400 V tri + neutre + terre, 50 Hz'],
          ['Puissance', '0,55 kW (2,00 A)'],
          ['Poids', '164 kg']
        ]
      },
      {
        nom: 'Repose-pâton', marque: 'Bongard', modele: 'RP4 démonté 400/3/50', paysage: true,
        photos: ['depannage/repose-paton.jpg', 'depannage/repose-paton-plaque.jpg?v=2'],
        infos: [
          ['Numéro de série', '9300000000068889'],
          ['Fabriqué en', 'juillet 2018 (France)'],
          ['Électricité', '400 V tri + neutre + terre, 50–60 Hz'],
          ['Puissance', '0,25 kW (0,76 A)'],
          ['Poids', '320 kg']
        ]
      },
      {
        nom: 'Grand spirale', marque: 'VMI (Bertin)', modele: 'MAGECO 60', paysage: true,
        photos: ['depannage/grand-spirale.jpg', 'depannage/grand-spirale-plaque.jpg'],
        infos: [
          ['Numéro de machine', '174698'],
          ['Fabriqué le', '19/11/2014 (France)'],
          ['Électricité', '400 V, 50 Hz'],
          ['Puissance', '5,5 kW (13,8 A)'],
          ['Protection', 'IP 54']
        ]
      },
      {
        nom: 'Petit spirale', marque: 'Bongard', modele: 'Spiral Evo 50 E (SPIRAL EVO 50 E IId 400/3/50)', paysage: true,
        photos: ['depannage/petit-spirale.jpg', 'depannage/petit-spirale-plaque.jpg'],
        infos: [
          ['Numéro de série', '9300000000088731'],
          ['Fabriqué en', 'février 2020 (Italie)'],
          ['Électricité', '400 V tri + terre, 50 Hz'],
          ['Puissance', '1,60 kW (4,50 A)'],
          ['Poids', '220 kg']
        ]
      },
      {
        nom: 'Axe oblique', marque: 'Phebus (Vendée Mécanique)', modele: 'Phebus 2000, type 2280S', paysage: true,
        photos: ['depannage/axe-oblique.jpg', 'depannage/axe-oblique-plaque.jpg'],
        infos: [
          ['Numéro', '89292'],
          ['Année', '1983'],
          ['Fabricant', 'Vendée Mécanique, Montaigu (France)']
        ]
      },
      {
        nom: 'Four à sole', marque: 'Bongard', modele: 'Orion Evo (capacité standard)', paysage: true,
        photos: ['depannage/four-sole.jpg', 'depannage/four-sole-plaque.jpg'],
        infos: [
          ['Numéro de série', '9300000000133563'],
          ['Mis en service le', '03/08/2023'],
          ['Électricité', '3N~ 400 V, 50 Hz'],
          ['Logiciel écran (IHM)', 'v1.2.18.0'],
          ['Logiciel BSP GMC139', 'v1.2.18.0'],
          ['Logiciel ES master / slave', 'v0.2.35 / v0.2.35']
        ]
      },
      {
        nom: "Doseur d'eau programmable", marque: 'Sorema', modele: 'VBDDOS-653130+SP (DMT-PROG15-35-3V 50 Hz + SP)', paysage: true,
        photos: ['depannage/doseur.jpg', 'depannage/doseur-plaque.jpg'],
        infos: [
          ['Numéro de série', '21-07-D00247'],
          ['Année', '2021 (France)'],
          ['Températures', 'de 1 °C à 60 °C'],
          ['Pression', '3 bars'],
          ['Débit d’eau', '2,1 m³/h'],
          ['Électricité', '240 V mono + terre, 50 Hz'],
          ['Puissance maxi', '0,06 kW (0,3 A)']
        ]
      },
      {
        nom: 'Four ventilé Houno', marque: 'Houno', modele: 'CPE 1.10 (Visual Cooking)', paysage: true,
        photos: ['depannage/four-ventile.jpg', 'depannage/four-ventile-plaque.jpg'],
        infos: [
          ['Numéro de série', '19 09 74147'],
          ['Référence (Dia.)', '310000059.02'],
          ['Électricité', '400 V 3N~, 50–60 Hz'],
          ['Puissance', '18 kW'],
          ["Pression d'eau", '2,5 à 6 bars']
        ]
      },
      {
        nom: 'Four ventilé Krystal', marque: 'Bongard', modele: 'Krystal 46.10 (four à convection)', paysage: true,
        photos: ['depannage/four-krystal.jpg', 'depannage/four-krystal-plaque.jpg'],
        infos: [
          ['Numéro de série', '9300000000060327'],
          ['Fabriqué en', 'janvier 2017 (France)'],
          ['Électricité', '400 V tri + neutre + terre, 50–60 Hz'],
          ['Puissance', '18,6 kW (27,7 A)'],
          ['Poids', '220 kg']
        ]
      }
    ]
  },
  {
    nom: 'RAV FROID', tel: '06 11 25 28 50', metier: 'Technicien froid',
    machines: [
      {
        nom: "Refroidisseur d'eau", marque: 'Sorema (Materbon)', modele: 'Optimum 360 - V003', paysage: true,
        photos: ['depannage/refroidisseur.jpg', 'depannage/refroidisseur-plaque.jpg'],
        infos: [
          ['Numéro de série', '10-08-R0446'],
          ['Année', '2010'],
          ['Volume de la cuve', '135 L'],
          ['Gaz réfrigérant', 'R404A (0,38 kg)'],
          ['Compresseur', '3/8 CV'],
          ['Électricité', '240 V mono + terre, 50 Hz'],
          ['Puissance maxi', '0,703 kW (4 A)']
        ]
      },
      {
        nom: 'Pompe du refroidisseur', marque: 'Ebara (Italie)', modele: 'Matrix 5-9T', paysage: true,
        photos: ['depannage/pompe-refroidisseur.jpg', 'depannage/pompe-refroidisseur-plaque.jpg'],
        infos: [
          ['Numéro de série', 'M5-9T-230400'],
          ['Débit', '2 à 8 m³/h (hauteur 38 à 63 m)'],
          ['Électricité', '3~ 400 V, 50 Hz'],
          ['Puissance', '1,10 kW / 1,5 CV (2,6 A)'],
          ['Vitesse', '2 900 tours/min'],
          ['Protection', 'IP 55, classe F'],
          ['Maxi', '70 °C, 10 bars']
        ]
      },
      {
        nom: 'Chambre froide boulangerie', marque: 'Régulation Cooleo', modele: 'Coffret universel CCUT-BM-6A', paysage: true,
        photos: ['depannage/chambre-froide-boulangerie.jpg', 'depannage/chambre-froide-boulangerie-coffret.jpg'],
        infos: [
          ['Où', 'Labo boulangerie'],
          ['Régulation', 'Coffret Cooleo (au-dessus de la porte)']
        ]
      }
    ]
  },
  {
    nom: 'PIERRE', tel: '06 51 24 24 31', metier: 'Électricien',
    machines: []
  }
];

const onglet = ref(0);
const societe = computed(() => SOCIETES[onglet.value]);
const lienTel = (t) => 'tel:+33' + t.replace(/\D/g, '').replace(/^0/, '');
const ouverte = ref(null);
const zoom = ref(null);
</script>

<template>
  <div v-if="SOCIETES.length > 1" class="onglets" role="tablist">
    <button v-for="(s, i) in SOCIETES" :key="s.nom" role="tab" :aria-selected="onglet === i" :class="{ on: onglet === i }" @click="onglet = i; ouverte = null">{{ s.nom }}</button>
  </div>
  <div v-else class="onglets" role="tablist"><button role="tab" aria-selected="true" class="on">{{ SOCIETES[0].nom }}</button></div>

  <div class="card appel">
    <div class="soc">{{ societe.nom }}<span v-if="societe.metier"> · {{ societe.metier }}</span></div>
    <a class="bouton-appel" :href="lienTel(societe.tel)"><Icone e="📞" /> {{ societe.tel }}</a>
    <p class="aide">Touche le numéro pour appeler. Garde la fiche de la machine ouverte : ils demandent souvent le modèle et le numéro de série.</p>
  </div>

  <h2 class="titre-machines">Machines</h2>
  <p v-if="!societe.machines.length" class="vide-machines">Pas encore de machine dans cet onglet.</p>
  <div v-for="(m, i) in societe.machines" :key="m.nom" class="card machine" :class="{ ouverte: ouverte === i }">
    <button class="entete-machine" :aria-expanded="ouverte === i" @click="ouverte = ouverte === i ? null : i">
      <img :src="m.photos[0]" alt="" class="vignette">
      <span class="txt"><b>{{ m.nom }}</b><small>{{ m.marque }}</small></span>
      <span class="chevron" aria-hidden="true">›</span>
    </button>
    <div v-if="ouverte === i" class="detail">
      <div class="photos" :class="{ paysage: m.paysage }">
        <button v-for="p in m.photos" :key="p" class="photo" @click="zoom = p"><img :src="p" :alt="m.nom"></button>
      </div>
      <dl>
        <div><dt>Modèle</dt><dd>{{ m.modele }}</dd></div>
        <div v-for="[k, v] in m.infos" :key="k"><dt>{{ k }}</dt><dd>{{ v }}</dd></div>
      </dl>
      <a class="bouton-appel petit" :href="lienTel(societe.tel)"><Icone e="📞" /> Appeler {{ societe.nom }} pour cette machine</a>
    </div>
  </div>

  <div v-if="zoom" class="zoom" role="dialog" aria-modal="true" @click="zoom = null">
    <img :src="zoom" alt="">
    <span class="fermer">Touche pour fermer</span>
  </div>
</template>

<style scoped>
.onglets { display: flex; gap: 8px; margin: 4px 0 14px; overflow-x: auto; }
.onglets button { min-height: 44px; padding: 0 20px; border-radius: 999px; border: 1px solid var(--bordure, #e0d6cc); background: var(--surface, #fff); color: var(--texte, #241A14); font: 700 15px 'Inter', sans-serif; letter-spacing: .04em; }
.onglets button.on { background: var(--sombre, #2A1D17); color: #fff; border-color: transparent; }
.appel { text-align: center; padding: 22px 20px; }
.appel .soc { font: 800 15px 'Inter', sans-serif; letter-spacing: .12em; color: var(--texte-2, #6B5B52); margin-bottom: 12px; }
.bouton-appel { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 60px; border-radius: 16px; background: #2E7D32; color: #fff; font: 800 24px 'Inter', sans-serif; text-decoration: none; letter-spacing: .02em; }
.bouton-appel:active { transform: scale(.98); }
.bouton-appel.petit { font-size: 16px; min-height: 50px; margin-top: 14px; }
.appel .aide { margin: 12px 0 0; font-size: 14px; color: var(--texte-2, #6B5B52); line-height: 1.4; }
.vide-machines { margin: 0 4px; color: var(--texte-2, #6B5B52); font-size: 15px; }
.titre-machines { margin: 22px 4px 10px; }
.machine { padding: 0; overflow: hidden; }
.entete-machine { width: 100%; display: flex; align-items: center; gap: 14px; padding: 12px 16px; border: none; background: none; color: inherit; text-align: left; min-height: 76px; }
.vignette { width: 56px; height: 56px; object-fit: contain; border-radius: 12px; background: #fff; flex: none; }
.txt { flex: 1; display: flex; flex-direction: column; gap: 2px; font-size: 18px; }
.txt small { font-size: 14px; color: var(--texte-2, #6B5B52); }
.chevron { font-size: 28px; color: var(--texte-2, #6B5B52); transition: transform .25s cubic-bezier(.2,.8,.2,1); }
.ouverte .chevron { transform: rotate(90deg); }
.detail { padding: 0 16px 16px; }
.photos { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.photo { padding: 0; border: 1px solid var(--bordure, #e0d6cc); border-radius: 14px; overflow: hidden; background: #fff; aspect-ratio: 3 / 4; }
.photos.paysage { grid-template-columns: 1fr; }
.photos.paysage .photo { aspect-ratio: auto; display: flex; justify-content: center; }
.photos.paysage .photo img { width: auto; max-width: 100%; height: auto; max-height: 360px; }
.photo img { width: 100%; height: 100%; object-fit: contain; display: block; }
dl { margin: 14px 0 0; }
dl div { display: flex; justify-content: space-between; gap: 12px; padding: 10px 0; border-top: 1px solid var(--bordure, #eee4dc); font-size: 15px; }
dt { color: var(--texte-2, #6B5B52); }
dd { margin: 0; font-weight: 600; text-align: right; }
.zoom { position: fixed; inset: 0; z-index: 2000; background: rgba(0,0,0,.92); display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 16px; }
.zoom img { max-width: 100%; max-height: 85vh; object-fit: contain; border-radius: 10px; background: #fff; }
.zoom .fermer { color: #fff; opacity: .7; margin-top: 14px; font-size: 14px; }
@media (prefers-reduced-motion: reduce) { .chevron { transition: none; } }
</style>
