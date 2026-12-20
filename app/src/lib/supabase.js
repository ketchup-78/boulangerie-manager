// Client Supabase (créé par supabase-config.js, chargé avant les pages)
// supabase-config.js le déclare avec « const » : on le lit directement, window en secours
// eslint-disable-next-line no-undef
export const db = () => (typeof supabaseClient !== 'undefined' ? supabaseClient : window.supabaseClient);
