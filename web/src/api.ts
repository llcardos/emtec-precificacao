// Cliente HTTP central: injeta o token e padroniza erros
export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('token');
  const res = await fetch(`/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (res.status === 401 && token) { localStorage.removeItem('token'); localStorage.removeItem('user'); location.reload(); }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? 'Erro na requisição');
  return data;
}
