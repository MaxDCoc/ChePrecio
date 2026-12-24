// En la web no hay llavero: la sesión queda en el navegador, como en cualquier
// página
export const secureStorage = {
  getItem: (key: string) => localStorage.getItem(key),
  setItem: (key: string, value: string) => localStorage.setItem(key, value),
  removeItem: (key: string) => localStorage.removeItem(key),
};
