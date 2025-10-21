
// Robust CSV parser handling CRLF/CR/LF, quoted cells, commas, and extra whitespace
export function parseCSV(text) {
  if (!text) return [];
  const norm = text.replace(/\r\n|\r/g, "\n");
  const rows = [];
  let cell = '';
  let row = [];
  let inQuotes = false;
  for (let i = 0; i < norm.length; i++) {
    const ch = norm[i];
    const next = norm[i+1];
    if (inQuotes) {
      if (ch === '"') {
        if (next === '"') { cell += '"'; i++; } else { inQuotes = false; }
      } else { cell += ch; }
    } else {
      if (ch === '"') { inQuotes = true; }
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else { cell += ch; }
    }
  }
  if (cell.length > 0 || row.length > 0) { row.push(cell); rows.push(row); }
  if (rows.length === 0) return [];
  const trimmed = rows.map(r => r.map(c => (c ?? '').trim()));
  const header = trimmed[0].map(h => (h || '').toLowerCase().trim());
  const data = trimmed.slice(1).filter(r => r.some(c => c && c.length));
  return data.map(r => {
    const obj = {};
    for (let i = 0; i < header.length; i++) obj[header[i] || `col${i}`] = (r[i] ?? '').trim();
    return obj;
  });
}

export function normalizeStrand(s) { if (!s) return s; return s.trim().replace(/^the\s+/i, ''); }

export function mapContacts(rows) {
  return rows.map(r => {
    const get = (k) => {
      const v = r[k] ?? r[k.toLowerCase()] ?? r[k.toUpperCase()];
      return typeof v === 'string' ? v.trim() : v;
    };
    const id = get('id') || '';
    const firstName = get('firstname') || get('first_name') || '';
    const lastName = get('lastname') || get('last_name') || '';
    const parentName = get('parentname') || get('parent_name') || '';
    const parentEmail = get('parentemail') || get('parent_email') || '';
    const yearsRaw = get('years') || '';
    const years = yearsRaw.split(/\s*[|,]\s*/).filter(Boolean);
    const pronouns = get('pronouns') || '';
    const gender = get('gender') || '';
    return { id, firstName, lastName, parentName, parentEmail, years, pronouns, gender };
  }).filter(c => c.parentEmail && c.firstName);
}

export function mapCurriculum(rows) {
  return rows.map(r => {
    const get = (k) => {
      const v = r[k] ?? r[k.toLowerCase()] ?? r[k.toUpperCase()];
      return typeof v === 'string' ? v.trim() : v;
    };
    const year = get('year');
    const subject = get('subject');
    const strandOrig = get('strand');
    const strand = normalizeStrand(strandOrig);
    const lesson = get('lesson');
    const topic = get('topic');
    const template1 = get('template1') || '';
    const template2 = get('template2') || '';
    const template3 = get('template3') || '';
    return { year, subject, strand, strandOrig, lesson, topic, template1, template2, template3 };
  }).filter(r => r.year && r.subject && r.strand && r.lesson);
}

export function mapTutors(rows) {
  return rows.map(r => {
    const get = (k) => {
      const v = r[k] ?? r[k.toLowerCase()] ?? r[k.toUpperCase()];
      return typeof v === 'string' ? v.trim() : v;
    };
    const id = get('id') || '';
    const firstName = get('firstname') || get('first_name') || '';
    const lastName = get('lastname') || get('last_name') || '';
    const name = get('name') || [firstName, lastName].filter(Boolean).join(' ');
    const email = get('email') || get('tutoremail') || '';
    return { id, name, email };
  }).filter(t => t.name);
}

// ---- Pronoun helpers ----
function makeSet(base) {
  if (base === 'she') {
    return { base:'she/her', subject:'she', object:'her', possessiveAdj:'her', possessive:'hers', reflexive:'herself', be:'is', have:'has', do:'does' };
  }
  if (base === 'he') {
    return { base:'he/him', subject:'he', object:'him', possessiveAdj:'his', possessive:'his', reflexive:'himself', be:'is', have:'has', do:'does' };
  }
  return { base:'they/them', subject:'they', object:'them', possessiveAdj:'their', possessive:'theirs', reflexive:'themselves', be:'are', have:'have', do:'do' };
}
function makeCustomSet(base) { return { base, subject:base, object:base, possessiveAdj:base+"'s", possessive:base+"'s", reflexive:base+'self', be:'are', have:'have', do:'do' }; }
export function resolvePronounSet(pronounsRaw, genderRaw) {
  const norm = (s) => (s || '').trim().toLowerCase();
  let p = norm(pronounsRaw);
  const g = norm(genderRaw);
  if (!p) {
    if (g === 'male' || g === 'm' || g === 'boy' || g === 'man') p = 'he/him';
    else if (g === 'female' || g === 'f' || g === 'girl' || g === 'woman' || g === 'lady') p = 'she/her';
  }
  if (!p) p = 'they/them';
  const parts = p.split(/[\s,;/]+/).filter(Boolean);
  let primary = parts[0];
  if (primary === 'she') return makeSet('she');
  if (primary === 'he') return makeSet('he');
  if (primary === 'they') return makeSet('they');
  return makeCustomSet(primary);
}
function capFirst(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
export function replaceTokenAll(text, token, value) {
  if (!text) return text;
  return text
    .replaceAll(`{${token}}`, value)
    .replaceAll(`{${capFirst(token)}}`, capFirst(value));
}
export function applySubstitutions(template, { name, topic, pronounSet }) {
  let out = template || '';
  if (!out) return out;
  const p = pronounSet || makeSet('they');
  out = replaceTokenAll(out, 'name', name || '');
  out = replaceTokenAll(out, 'topic', topic || '');
  out = replaceTokenAll(out, 'they', p.subject);
  out = replaceTokenAll(out, 'them', p.object);
  out = replaceTokenAll(out, 'their', p.possessiveAdj);
  out = replaceTokenAll(out, 'theirs', p.possessive);
  out = replaceTokenAll(out, 'themself', p.reflexive);
  out = replaceTokenAll(out, 'is_are', p.be);
  out = replaceTokenAll(out, 'has_have', p.have);
  out = replaceTokenAll(out, 'does_do', p.do);
  return out;
}
