<!-- Bulles de messages (vert en bas, rouge en haut) et panneau de confirmation. Piloté par lib/notif.js -->
<script setup>
import { watch, onUnmounted } from 'vue';
import { etatNotif, fermerBulle } from '@/lib/notif.js';

function agir(type) { const b = etatNotif[type]; fermerBulle(type); b.fnAction && b.fnAction(); }

// Échap ferme le panneau de confirmation
const clavier = (e) => { if (e.key === 'Escape' && etatNotif.feuille) etatNotif.feuille.resoudre(false); };
watch(() => etatNotif.feuille, (f) => { if (f) document.addEventListener('keydown', clavier); else document.removeEventListener('keydown', clavier); });
onUnmounted(() => document.removeEventListener('keydown', clavier));
</script>

<template>
  <Transition name="nt-haut">
    <div v-if="etatNotif.ko" :key="etatNotif.ko.id" class="nt ko" role="alert">
      <span class="tx">{{ etatNotif.ko.texte }}</span>
      <button v-if="etatNotif.ko.action" class="ac" @click="agir('ko')">{{ etatNotif.ko.action }}</button>
      <button class="x" aria-label="Fermer" @click="fermerBulle('ko')">✕</button>
    </div>
  </Transition>
  <Transition name="nt-bas">
    <div v-if="etatNotif.ok" :key="etatNotif.ok.id" class="nt ok" role="status">
      <span class="tx">{{ etatNotif.ok.texte }}</span>
      <button v-if="etatNotif.ok.action" class="ac" @click="agir('ok')">{{ etatNotif.ok.action }}</button>
      <button class="x" aria-label="Fermer" @click="fermerBulle('ok')">✕</button>
    </div>
  </Transition>
  <Transition name="nt-feuille">
    <div v-if="etatNotif.feuille" id="nt-feuille" @click.self="etatNotif.feuille.resoudre(false)">
      <div class="f" role="dialog" aria-modal="true">
        <h3>{{ etatNotif.feuille.titre }}</h3>
        <p v-if="etatNotif.feuille.detail">{{ etatNotif.feuille.detail }}</p>
        <button :class="[etatNotif.feuille.danger ? 'rouge' : 'rose', 'ok']" @click="etatNotif.feuille.resoudre(true)">{{ etatNotif.feuille.bouton }}</button>
        <button class="non" @click="etatNotif.feuille.resoudre(false)">{{ etatNotif.feuille.non }}</button>
      </div>
    </div>
  </Transition>
</template>

<style>
.nt { position: fixed; left: 16px; right: 16px; z-index: 9999; max-width: 560px; margin: 0 auto; border-radius: 16px; padding: 12px 14px; font: 600 15px/1.35 'Inter', -apple-system, sans-serif; display: flex; align-items: center; gap: 10px; box-shadow: 0 10px 30px rgba(0,0,0,.18); }
.nt.ok { bottom: calc(20px + env(safe-area-inset-bottom)); background: var(--surface, #fff); color: var(--vert-texte, #1B5E20); }
.nt.ko { top: calc(14px + env(safe-area-inset-top)); background: #C62828; color: #fff; }
.nt .tx { flex: 1; }
.nt button { flex: none; min-height: 36px; border: none; border-radius: 99px; padding: 0 14px; font: 700 14px 'Inter', sans-serif; cursor: pointer; }
.nt.ko button { background: var(--surface, #fff); color: var(--rouge-texte, #C62828); }
.nt.ok button { background: none; color: var(--vert-texte, #1B5E20); text-decoration: underline; }
.nt .x { background: none !important; color: inherit !important; font-size: 18px; padding: 0 4px; opacity: .8; }
.nt-haut-enter-active, .nt-haut-leave-active, .nt-bas-enter-active, .nt-bas-leave-active { transition: opacity .2s, transform .28s cubic-bezier(.2,.8,.2,1); }
.nt-haut-enter-from, .nt-haut-leave-to { opacity: 0; transform: translateY(-16px); }
.nt-bas-enter-from, .nt-bas-leave-to { opacity: 0; transform: translateY(16px); }
/* Case oubliée et phrases sous les boutons (posées par lib/notif.js) */
.champ-erreur, .champ-erreur:focus { border: 2px solid #C62828 !important; background: var(--rouge-clair, #FFF5F5) !important; outline: none !important; box-shadow: 0 0 0 3px rgba(198,40,40,.15) !important; }
.txt-erreur { color: var(--rouge-texte, #C62828); font-size: 13px; font-weight: 600; margin: 4px 0 8px; }
.txt-info { color: var(--texte-2, #6B5B52); font-size: 13px; margin: 6px 0 0; text-align: center; }
/* Panneau de confirmation */
#nt-feuille { position: fixed; inset: 0; z-index: 10000; background: rgba(36,26,20,.4); display: flex; align-items: flex-end; justify-content: center; }
#nt-feuille .f { background: var(--surface, #fff); width: 100%; max-width: 640px; border-radius: 24px 24px 0 0; padding: 22px 20px calc(22px + env(safe-area-inset-bottom)); font-family: 'Inter', -apple-system, sans-serif; color: var(--texte, #241A14); }
#nt-feuille h3 { margin: 0 0 6px; font: 600 20px 'Fraunces', Georgia, serif; }
#nt-feuille p { margin: 0 0 6px; color: var(--texte-2, #6B5B52); font-size: 15px; }
#nt-feuille button { display: block; width: 100%; min-height: 54px; border-radius: 14px; font: 600 17px 'Inter', sans-serif; margin-top: 10px; border: 1px solid var(--bordure, #E2D8CD); background: var(--surface, #fff); color: var(--texte, #241A14); cursor: pointer; }
#nt-feuille button.rouge { background: #C62828; border-color: #C62828; color: #fff; }
#nt-feuille button.rose { background: #D81B7B; border-color: #D81B7B; color: #fff; }
.nt-feuille-enter-active, .nt-feuille-leave-active { transition: opacity .2s; }
.nt-feuille-enter-active .f, .nt-feuille-leave-active .f { transition: transform .28s cubic-bezier(.2,.8,.2,1); }
.nt-feuille-enter-from, .nt-feuille-leave-to { opacity: 0; }
.nt-feuille-enter-from .f, .nt-feuille-leave-to .f { transform: translateY(30px); }
@media (prefers-reduced-motion: reduce) { .nt-haut-enter-from, .nt-haut-leave-to, .nt-bas-enter-from, .nt-bas-leave-to, .nt-feuille-enter-from .f, .nt-feuille-leave-to .f { transform: none; } }
</style>
