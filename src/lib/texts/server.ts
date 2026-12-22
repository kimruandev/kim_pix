import { copy, createT, type Content } from "./t";

/** The current texts, on the server. Asked again at most every 5 minutes; the build's copy if the API is down. */
export async function getContent(): Promise<Content> {
  const api = (process.env.KIMPIX_API_URL ?? "").replace(/\/+$/, "").replace(/\/api$/, "");
  try {
    const res = await fetch(`${api}/api/v1/public/texts?locale=pt-BR`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(5000) });
    return res.ok ? ((await res.json()) as Content) : copy;
  } catch {
    return copy;
  }
}

export const getT = async () => createT((await getContent()).texts);
