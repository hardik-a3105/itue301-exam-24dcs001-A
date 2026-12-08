import { useEffect, useState } from 'react';
import { api, asList } from '../api';
import { useAuth } from '../context/AuthContext';

export default function useApiList(path, key) {
  const { token, logout } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api(path, { token }).then((data) => { if (active) setItems(asList(data, key)); })
      .catch((err) => { if (active) { if (err.status === 401) logout(); else setError(err.message); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [path, key, token, logout]);
  return { items, setItems, loading, error, setError, token, logout };
}
