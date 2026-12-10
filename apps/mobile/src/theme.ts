/**
 * Light and dark theme switch shared by mumb.sh and the daemon-served phone page.
 * The saved choice is applied before first paint by an inline script in the page head.
 */
const THEME_KEY = "mumb_theme";

export function wireThemeToggle() {
  const root = document.documentElement;
  // Pages may load this module from two bundles; wire the buttons once.
  if (root.dataset.themeWired) return;
  root.dataset.themeWired = "true";

  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const current = () =>
    root.dataset.theme === "dark" || root.dataset.theme === "light"
      ? root.dataset.theme
      : media.matches
        ? "dark"
        : "light";
  const sync = () => {
    const theme = current();
    document.querySelectorAll<HTMLButtonElement>("[data-theme-toggle]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(theme === "dark"));
    });
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
      meta.content = theme === "dark" ? "#161616" : "#f0f0f0";
    });
    const favicon = document.querySelector<HTMLLinkElement>('link#site-favicon[rel="icon"]');
    if (favicon) {
      favicon.href =
        root.dataset.theme === "dark"
          ? "/favicon-dark.svg"
          : root.dataset.theme === "light"
            ? "/favicon-light.svg"
            : "/favicon.svg";
    }
  };
  document.querySelectorAll<HTMLButtonElement>("[data-theme-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = current() === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        // storage unavailable
      }
      sync();
    });
  });
  media.addEventListener("change", sync);
  sync();
}
