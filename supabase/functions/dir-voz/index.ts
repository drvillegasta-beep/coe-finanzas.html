// COE · Mis pendientes por voz (Atajo de Siri). Recibe { clave, texto } y contesta en texto para que Siri lo lea.
// Entiende: agregar («llamar a Elena mañana a las 10, Morelia, urgente»), consultar («qué tengo hoy»),
// cumplir («ya pagué la renta») e informar («nota …»). La clave es personal y se desactiva en pendientes.html.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const di = (t: string, s = 200) => new Response(t, { status: s, headers: { "Content-Type": "text/plain; charset=utf-8" } });
const p2 = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());

// ── Mismo intérprete que pendientes.html (función entender) ──
const HN: Record<string, number> = { una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12 };
const DS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const MS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const plano = (s: string) => [...s].map((c) => { const b = c.normalize("NFD")[0]; return b.toLowerCase().length === 1 ? b.toLowerCase() : c; }).join("");
// deno-lint-ignore no-explicit-any
function entender(txt: string, ahora: Date): any {
  let s = txt.normalize("NFC").replace(/\s+/g, " ").trim(); const o: any = {};
  const saca = (re: RegExp) => { const m = re.exec(plano(s)); if (!m) return null; s = (s.slice(0, m.index) + " " + s.slice(m.index + m[0].length)).replace(/\s+/g, " ").trim(); return m; };
  const t = plano(s); let m: any;
  saca(/^(oye |por favor |claude,? )*(recuerdame|recordarme|anota|apunta|agrega|agregar|agregame|nuevo)( un| el)?( pendiente| recordatorio)?( urgente(?= de| para| que|:))?( que| de| para|:)? ?/);
  if (/\bmorelia\b/.test(t)) o.sede = "Morelia"; if (/\btacambaro\b/.test(t)) o.sede = o.sede ? null : "Tacámbaro";
  if (/\b(sin prisa|no urgente|no critico|cuando se pueda)\b/.test(t)) o.prioridad = "no_critico";
  else if (/\b(urgente|urgentes|critico|critica|urge)\b/.test(t)) o.prioridad = "critico"; else if (/\bmoderad[oa]\b/.test(t)) o.prioridad = "moderado";
  if (/\badministra(cion|tivo|tiva)\b/.test(t)) o.grupo = "Administración"; else if (/(?:^|,|\b(?:morelia|tacambaro|pendientes?|asuntos?)) ?personal(?:es)?\b/.test(t)) o.grupo = "Personal";
  else if (/\b(pag(o|os|ar|a)|transfer\w*|factura\w*|obra|contrat\w*|renta|banco|sat|tramite\w*|proveedor\w*|ingeniero|poliza|deposit\w*|nomina|contador\w*|cobr\w*)\b/.test(t)) o.grupo = "Administración";
  else if (/\b(mi (?:hij[oa]|espos[oa]|mama|papa|casa|familia)|familia\w*|cumpleanos|vacaciones|viaje|vuelo|hotel|pediatra|terreno|departamento)\b/.test(t)) o.grupo = "Personal";
  let h: number | null = null, mi = 0;
  if (saca(/\b(al|a) medio ?dia\b/)) h = 12;
  else if (m = saca(/\ba las? (\d{1,2}|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)\b(?:[:.](\d{2})| y (media|cuarto|\d{1,2})\b)?(?: ?(a\.? ?m\b\.?|p\.? ?m\b\.?|de la manana|de la tarde|de la noche|horas|hrs))?/)) {
    h = HN[m[1]] || +m[1]; mi = m[2] ? +m[2] : m[3] === "media" ? 30 : m[3] === "cuarto" ? 15 : +(m[3] || 0);
    const z = m[4] || "";
    if (/^p|tarde|noche/.test(z)) { if (h! < 12) h! += 12; } else if (/^a|manana/.test(z)) { if (h === 12) h = 0; } else if (!/^h/.test(z) && h! >= 1 && h! <= 7) h! += 12;
    if (h! > 23 || mi > 59) { h = null; mi = 0; }
  }
  const base = (n: number) => { const d = new Date(ahora); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
  let d: Date | null = null;
  if (saca(/\bpasado manana\b/)) d = base(2);
  else if (m = saca(/\b(?:para )?(?:el )?(?:dia )?(\d{1,2}|primero) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b(?: del? (\d{4}))?/)) {
    const dd = m[1] === "primero" ? 1 : +m[1], mm = MS.indexOf(m[2]); d = new Date(+(m[3] || ahora.getFullYear()), mm, dd, 12);
    if (d.getMonth() !== mm) d = null; else if (!m[3] && iso(d) < iso(ahora)) d.setFullYear(d.getFullYear() + 1);
  } else if (m = saca(/\b(?:para )?(?:el |este |proximo )+(domingo|lunes|martes|miercoles|jueves|viernes|sabado)\b/)) d = base(((DS.indexOf(m[1]) - ahora.getDay() + 7) % 7) || 7);
  else if (saca(/(?<!\bla |\bcada |\bde )\b(para )?manana\b/)) d = base(1);
  else if (saca(/\b(para )?hoy( mismo)?\b/)) d = base(0);
  if (saca(/\b(por|en) la manana\b/)) { if (h === null) h = 9; } else if (saca(/\b(por|en) la tarde\b/)) { if (h === null) h = 16; else if (h < 12) h += 12; } else if (saca(/\b(por|en) la noche\b/)) { if (h === null) h = 20; else if (h < 12) h += 12; }
  if (h !== null && !d) { d = base(0); if (h * 60 + mi <= ahora.getHours() * 60 + ahora.getMinutes()) d = base(1); }
  if (d) o.fecha = iso(d); if (h !== null) o.hora = p2(h) + ":" + p2(mi);
  const W = "(?:pendientes? (?:de |en )?)?(?:(?:morelia|tacambaro)(?: personal(?:es)?)?|administracion|urgentes?|critic[oa]|moderad[oa]|sin prisa|no urgente|no critico|prioridad(?: alta)?)";
  for (let k = 0; k < 8; k++) if (!saca(new RegExp("(?:^|[ ,;.:]+)(?<!\\b(?:a|al|la|hacia|desde|muy|es|con|del?) )(?:en |para |y |prioridad )?" + W + "[ .,;:]*$")) && !saca(new RegExp("^(?:en |para |de )?" + W + "\\s*[,;:.]+\\s*")) && !saca(/^(?:en )?(?:morelia|tacambaro) (?:personal(?:es)?|administracion)?\s*(?=\S)/) && !saca(/,\s*personal(?:es)?[ .,;:]*$/)) break;
  s = s.replace(/\s+([,.;:])/g, "$1").replace(/([,;:.])(?:\s*[,;:.])+/g, "$1").replace(/^[\s,;:.]+|[\s,;:.]+$/g, "");
  o.titulo = s ? s[0].toUpperCase() + s.slice(1) : ""; return o;
}

const ORD: Record<string, number> = { critico: 0, moderado: 1, no_critico: 2 };
const VACIAS = new Set("para como esta este esto ese esa que los las una uno del con por pendiente pendientes cumplido cumplida listo lista hecho hecha marca marcar termine terminado hice quedo favor".split(" "));
const raices = (s: string) => [...new Set(plano(s).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !VACIAS.has(w)).map((w) => w.slice(0, 3)))];

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return di("Este enlace solo funciona desde el Atajo.", 405);
  try {
    const c = await req.json().catch(() => ({})); const clave = String(c.clave || ""), texto = String(c.texto || "").trim().slice(0, 1500);
    if (!/^[0-9a-f]{48}$/.test(clave)) return di("La clave del atajo no es válida. Genere otra en Mis pendientes.", 401);
    const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(clave)))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const { data: tk } = await sb.from("dir_voz_tokens").select("propietario").eq("token_hash", hash).eq("activo", true).maybeSingle();
    if (!tk) return di("Este atajo fue desactivado. Genere otra clave en Mis pendientes.", 401);
    const yo = tk.propietario; await sb.from("dir_voz_tokens").update({ ultimo_uso: new Date().toISOString() }).eq("token_hash", hash);
    const { data: u } = await sb.from("fin_usuarios").select("activo").eq("id", yo).maybeSingle(); if (!u?.activo) return di("Usuario dado de baja.", 401);
    if (!texto) return di("No escuché nada. Intente de nuevo.");
    const ahora = new Date(Date.now() - 6 * 36e5), hoy = iso(ahora), t = plano(texto).replace(/^[^a-z0-9]+/, ""); // hora del centro de México
    const [rc, rp] = await Promise.all([sb.from("dir_columnas").select("id,sede,grupo").eq("propietario", yo).eq("activa", true).order("orden"),
      sb.from("dir_pendientes").select("id,titulo,prioridad,fecha,columna_id,created_at").eq("propietario", yo).eq("estado", "abierto").order("created_at", { ascending: false })]);
    if (rc.error || rp.error) throw rc.error || rp.error; const COLS = rc.data, PEN = rp.data;
    const nota = async (x: string) => { const { error } = await sb.from("dir_notas").insert({ propietario: yo, autor: "director", texto: x }); if (error) throw error; };

    if (/^(nota|informacion|dile a claude|mensaje para claude)\b/.test(t)) {
      const x = texto.replace(/^\s*(nota|informaci[oó]n|dile a claude|mensaje para claude)\s*(de que|que|para claude)?\s*[:,.]?\s*/i, ""); if (!x) return di("¿Qué nota guardo? Intente de nuevo.");
      await nota(x); return di("Nota guardada para Claude.");
    }
    if (/^(que (tengo(?! que)|pendientes|sigue|hay(?! que)|me falta)|cuales|cuantos|resumen|lee|leeme|dime|mis pendientes|pendientes( de hoy)?[.?]?$)/.test(t)) {
      const S = /morelia/.test(t) ? "Morelia" : /tacambaro/.test(t) ? "Tacámbaro" : null;
      const L = PEN.filter((p) => !S || COLS.find((k) => k.id === p.columna_id)?.sede === S).sort((a, b) => ORD[a.prioridad] - ORD[b.prioridad] || (a.fecha || "9").localeCompare(b.fecha || "9"));
      if (!L.length) return di("No tiene pendientes" + (S ? " en " + S : "") + ".");
      return di(`Tiene ${L.length} pendiente${L.length > 1 ? "s" : ""}${S ? " en " + S : ""}. ` + L.slice(0, 6).map((p, i) => `${i + 1}: ${p.titulo}${p.prioridad === "critico" ? ", urgente" : ""}${p.fecha && p.fecha < hoy ? ", vencido" : p.fecha === hoy ? ", para hoy" : ""}`).join(". ") + "." + (L.length > 6 ? ` Y ${L.length - 6} más.` : ""));
    }
    if (/^(ya (hice|pague|llame|termine|quedo|cumpli|envie|compre|revise|hable|fui|mande|entregue|firme|deposite|transferi)|cumplido|cumplida|terminado|termine|listo|hecho|marca)\b/.test(t)) {
      const R = raices(texto), E = PEN.map((p) => { const q = raices(p.titulo); return { p, n: R.filter((x) => q.includes(x)).length / Math.max(1, q.length) }; }).sort((a, b) => b.n - a.n);
      if (E[0] && E[0].n > 0.6 && (!E[1] || E[0].n > E[1].n)) {
        const { error } = await sb.from("dir_pendientes").update({ estado: "cumplido" }).eq("id", E[0].p.id).eq("propietario", yo); if (error) throw error;
        return di(`Marcado como cumplido: ${E[0].p.titulo}. Le quedan ${PEN.length - 1}.`);
      }
      await nota(texto); return di("No identifiqué cuál pendiente. No marqué ninguno; lo guardé como nota para Claude.");
    }
    const o = entender(texto, ahora); if (!o.titulo) return di("Me faltó qué hay que hacer. Intente de nuevo.");
    const ult = COLS.find((k) => k.id === PEN[0]?.columna_id) || COLS[0]; if (!ult) return di("Su tablero no tiene columnas.");
    const S = o.sede || ult.sede, G = o.grupo || "Administración", col = COLS.find((k) => k.sede === S && k.grupo === G) || COLS.find((k) => k.sede === S) || ult;
    const x: Record<string, unknown> = { propietario: yo, columna_id: col.id, titulo: o.titulo.slice(0, 300), prioridad: o.prioridad || "moderado", fecha: o.fecha || null, origen: "voz" };
    if (o.hora) { const av = new Date(`${o.fecha}T${o.hora}:00-06:00`); if (av.getTime() > Date.now()) x.aviso_at = av.toISOString(); }
    let r = await sb.from("dir_pendientes").insert(x), extra = "";
    if (r.error && /limite_10/.test(r.error.message)) { x.prioridad = "moderado"; r = await sb.from("dir_pendientes").insert(x); extra = " Esa columna ya tiene 10 urgentes, lo dejé como moderado."; }
    if (r.error) throw r.error;
    const f = o.fecha ? (o.fecha === hoy ? "hoy" : "el " + new Date(o.fecha + "T12:00:00").toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" })) : "";
    return di(`Guardado en ${col.sede}, ${col.grupo}: ${o.titulo}${x.prioridad === "critico" ? ", urgente" : ""}${f ? ", " + f : ""}${x.aviso_at ? " a las " + o.hora.replace(/^0/, "") + ". Le aviso" : ""}.${extra}`);
  } catch (e) { console.error("dir-voz", (e as Error)?.message); return di("No se pudo guardar. Intente de nuevo en un momento.", 500); }
});
