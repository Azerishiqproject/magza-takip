export const GLASS_STORAGE_KEY = "mithra-liquid-glass";

// Apply the saved material before paint, independently of the selected color theme.
export const glassBootstrap = `(()=>{let g=false;try{g=localStorage.getItem(${JSON.stringify(GLASS_STORAGE_KEY)})==="true"}catch{}document.documentElement.dataset.glass=String(g)})()`;
