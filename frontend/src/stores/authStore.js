import { create } from 'zustand';

const tokenKey = 'auth_token';
const userKey = 'auth_user';

function clearSession() {
  for (const storage of [localStorage, sessionStorage]) {
    storage.removeItem(tokenKey);
    storage.removeItem(userKey);
  }
}

let activeStorage = sessionStorage.getItem(tokenKey) ? sessionStorage : localStorage;

export const useAuthStore = create((set) => ({
  user: (() => {
    try {
      return JSON.parse(activeStorage.getItem(userKey));
    } catch {
      return null;
    }
  })(),
  token: activeStorage.getItem(tokenKey),

  login: (user, token, remember = true) => {
    clearSession();
    activeStorage = remember ? localStorage : sessionStorage;
    activeStorage.setItem(tokenKey, token);
    activeStorage.setItem(userKey, JSON.stringify(user));
    set({ user, token });
  },

  logout: () => {
    clearSession();
    set({ user: null, token: null });
  },

  updateUser: (updatedFields) => {
    set((state) => {
      const newUser = { ...state.user, ...updatedFields };
      if (activeStorage.getItem(tokenKey) === state.token && state.token) {
        activeStorage.setItem(userKey, JSON.stringify(newUser));
      }
      return { user: newUser };
    });
  },
}));
