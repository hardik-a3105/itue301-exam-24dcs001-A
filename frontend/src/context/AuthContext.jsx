import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const AuthContext = createContext(null);
const STORAGE_KEY = 'swiftparcel_auth';
const EMPTY = { customer: null, token: null, role: null };

function readStored() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || EMPTY;
  } catch {
    return EMPTY;
  }
}

// Fallback: the JWT payload contains { id, role }
function roleFromToken(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)).role || null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(readStored);

  const login = useCallback((customer, token) => {
    const role = customer?.role || roleFromToken(token) || 'customer';
    const next = { customer, token, role };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setAuth(next);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setAuth(EMPTY);
  }, []);

  const value = useMemo(() => ({ ...auth, login, logout }), [auth, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
