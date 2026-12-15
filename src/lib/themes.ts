export const THEME_STORAGE_KEY = "mithra-theme";
export const DEFAULT_THEME = "light";
export const THEMES = [
  { id: "light", name: "Açık", description: "Beyaz yüzeyler, net çizgiler. Günlük çalışma için sade bir görünüm.", palette: { canvas: "#f4f5f7", surface: "#ffffff", line: "#e0e3e8", ink: "#1c2430", accent: "#315d9b" } },
  { id: "sand", name: "Kum", description: "Krem zemin ve sıcak tonlar. Daha yumuşak bir çalışma alanı.", palette: { canvas: "#f3efe7", surface: "#fffdf8", line: "#e2daca", ink: "#38332a", accent: "#785d3c" } },
  { id: "night", name: "Gece", description: "Grafit yüzeyler ve dengeli renkler. Düşük ışıkta rahat kullanım.", palette: { canvas: "#151719", surface: "#1e2124", line: "#34393e", ink: "#e5e7ea", accent: "#98b4d5" } },
] as const;
export type ThemeId = typeof THEMES[number]["id"];
export const isTheme = (value: unknown): value is ThemeId => THEMES.some((theme) => theme.id === value);

// Runs before first paint so a saved dark theme never flashes a light screen.
export const themeBootstrap = `(()=>{let t=${JSON.stringify(DEFAULT_THEME)};try{const s=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(${JSON.stringify(THEMES.map((theme) => theme.id))}.includes(s))t=s}catch{}document.documentElement.dataset.theme=t})()`;
