export function phoneViewportZoom(viewport: number, width: number, height: number) {
  if (width <= 0 || height <= 0 || viewport <= width * 1.08) return 1;
  if (width > 650 && (height > 540 || width > 1024)) return 1;
  return viewport / width;
}

export function pageZoom() {
  return Number(document.documentElement.style.getPropertyValue("--page-zoom")) || 1;
}

export function fitPhoneViewport() {
  // Desktop mode can ignore the viewport meta tag and fit a 980px page on a phone.
  // Use the layout viewport here so pinch zoom and the keyboard keep native behavior.
  if (!CSS.supports("zoom", "1")) return;
  const root = document.documentElement;
  function fit() {
    const zoom = phoneViewportZoom(root.clientWidth, screen.width, screen.height);
    if (zoom === pageZoom()) return;
    if (zoom === 1) {
      document.body.style.removeProperty("zoom");
      root.style.removeProperty("--page-zoom");
    } else {
      document.body.style.zoom = String(zoom);
      root.style.setProperty("--page-zoom", String(zoom));
    }
  }
  fit();
  window.addEventListener("resize", fit, { passive: true });
}
