// Vereins-Standardwerte. Änderungen in der App (Einstellungen) überschreiben diese lokal.
export const defaults = {
  team: 'Eltern-Kind 2026/27',
  design: 'classic',
  colors: {
    primary: '#16518B',
    accent: '#E0B13E',
  },
  // Vereinswappen: SVG (bevorzugt) oder PNG mit transparentem Hintergrund
  crestUrl: 'assets/wappen.svg',
  crestData: null, // per Upload in der App gesetzt (Data-URL)
  removeBg: false, // Foto-Hintergrund durch Design-Hintergrund ersetzen
};

// Ausgabeformat: Zoemini druckt 2 x 3 Zoll -> Seitenverhältnis 2:3
export const OUTPUT = { width: 1200, height: 1800, mime: 'image/jpeg', quality: 0.95 };
