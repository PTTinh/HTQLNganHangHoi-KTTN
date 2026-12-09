import { create } from 'zustand';

const storageKey = 'kttn-color-mode';
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
const { dataset } = document.documentElement;

export const useColorMode = create((set) => {
  function applyPreference(value) {
    const preference = value === 'light' || value === 'dark' ? value : 'system';
    const theme = preference === 'system' ? (systemTheme.matches ? 'dark' : 'light') : preference;
    dataset.theme = theme;
    dataset.themePreference = preference;
    set({ preference, theme });
  }

  systemTheme.addEventListener('change', () => applyPreference(dataset.themePreference));
  window.addEventListener('storage', (event) => {
    if (event.key === storageKey || event.key === null) applyPreference(event.newValue);
  });

  return {
    preference: dataset.themePreference || 'system',
    theme: dataset.theme || 'light',
    setPreference(value) {
      applyPreference(value);
      try {
        localStorage.setItem(storageKey, dataset.themePreference);
      } catch {
        // The active page can still switch themes without storage.
      }
    },
  };
});
