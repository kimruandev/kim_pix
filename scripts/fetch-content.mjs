/**
 * Downloads the texts and form limits from the backend into src/lib/texts/copy.json.
 * Runs before every build. The site shows this copy when the API does not answer, and refreshes it
 * in the browser when it does. Never edit copy.json by hand: change the text in the backend.
 */
import { readFile, writeFile } from "node:fs/promises";

try {
  process.loadEnvFile(".env.local");
} catch {
  // no local file: on Render the variables are already set
}

const file = new URL("../src/lib/texts/copy.json", import.meta.url);
const old = JSON.parse(await readFile(file, "utf8").catch(() => "{}"));
const api = (process.env.KIMPIX_API_URL ?? "").replace(/\/+$/, "").replace(/\/api$/, "");

async function get(path) {
  // The free backend sleeps when idle and takes up to a minute to wake up.
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${api}/api/v1/public/${path}`, { signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      if (attempt === 3) throw new Error(`${path}: ${e.message}`);
    }
  }
}

try {
  if (!api) throw new Error("KIMPIX_API_URL is not set");
  const [live, formRules] = await Promise.all([get("texts?locale=pt-BR"), get("form-rules")]);
  // A text removed from the backend stays in the copy, so a screen that still uses it does not break.
  const texts = Object.fromEntries(Object.entries({ ...old.texts, ...live.texts }).sort(([a], [b]) => (a < b ? -1 : 1)));
  await writeFile(file, JSON.stringify({ locale: live.locale, version: live.version, texts, formRules }, null, 2) + "\n");
  console.log(`Texts ${live.version}: ${Object.keys(live.texts).length} from the API.`);
} catch (e) {
  if (!old.texts) throw e;
  console.warn(`Could not download the texts (${e.message}). Building with the saved copy, version ${old.version}.`);
}
