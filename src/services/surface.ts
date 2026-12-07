// Transição "subir à superfície": o oceano do onboarding sobe e revela a home.
// O onboarding pede a transição; o layout do app a mostra uma vez ao chegar.

const SURFACE_KEY = "nivelo_surface";

export function requestSurfaceTransition() {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(SURFACE_KEY, "1");
}

/** Devolve se há uma transição pendente e já a consome. */
export function consumeSurfaceTransition() {
  if (typeof window === "undefined") return false;
  const pending = window.sessionStorage.getItem(SURFACE_KEY) === "1";
  window.sessionStorage.removeItem(SURFACE_KEY);
  return pending;
}
