// Cliente HTTP central: injeta o token, trata rede fora do ar, respostas não-JSON e mensagens da API
export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('token');
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error('Não foi possível conectar ao servidor. Verifique sua conexão.');
  }

  // Sessão expirou: limpa só a autenticação (mantém preferências como o tema)
  if (res.status === 401 && token) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    sessionStorage.setItem('sessionExpired', '1'); // o App mostra o aviso depois do reload
    location.reload();
    return new Promise<T>(() => {}); // segura a tela até recarregar (evita toast de erro duplicado)
  }

  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* resposta não-JSON (ex: proxy/nginx) */ }

  if (!res.ok) {
    if (res.status >= 502 && res.status <= 504) throw new Error('Servidor indisponível no momento. Tente novamente.');
    if (res.status === 429) throw new Error(data?.error ?? 'Muitas requisições. Aguarde um pouco e tente novamente.');
    if (res.status === 403) throw new Error(data?.error ?? 'Você não tem permissão para esta ação.');
    // Usuário vê só as mensagens amigáveis; o nome técnico do campo fica no Network (DevTools)
    const msgs: string[] = Array.isArray(data?.details) ? data.details.map((d: any) => d.message) : [];
    const base = msgs.length ? [...new Set(msgs)].join('. ') : (data?.error ?? `Erro inesperado (${res.status})`);
    const details = '';
    const ref = data?.requestId ? ` (código: ${data.requestId.slice(0, 8)})` : '';
    throw new Error(base + details + ref);
  }
  return data as T;
}
