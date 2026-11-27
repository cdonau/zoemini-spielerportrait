// Design-Registry: Für ein neues Design eine Datei nach dem Muster von classic.js
// anlegen und hier in die Liste aufnehmen. Die Auswahl erscheint dann automatisch in der App.
import classic from './classic.js';

const all = [classic];

export const designs = Object.fromEntries(all.map(d => [d.id, d]));
