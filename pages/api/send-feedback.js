
import nodemailer from 'nodemailer';

function resolvePronounSet(pronounsRaw, genderRaw) {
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
  if (primary === 'she') return { subject:'she', object:'her', possAdj:'her', poss:'hers', refl:'herself', be:'is', have:'has', do:'does' };
  if (primary === 'he') return { subject:'he', object:'him', possAdj:'his', poss:'his', refl:'himself', be:'is', have:'has', do:'does' };
  return { subject:'they', object:'them', possAdj:'their', poss:'theirs', refl:'themselves', be:'are', have:'have', do:'do' };
}
function capFirst(s){ return s? s.charAt(0).toUpperCase()+s.slice(1):s; }
function replaceTokenAll(text, token, value){
  return text.replaceAll(`{${token}}`, value).replaceAll(`{${capFirst(token)}}`, capFirst(value));
}
function applySubstitutions(template, { name, topic, p }) {
  let out = template || '';
  if (!out) return out;
  out = replaceTokenAll(out, 'name', name || '');
  out = replaceTokenAll(out, 'topic', topic || '');
  out = replaceTokenAll(out, 'they', p.subject);
  out = replaceTokenAll(out, 'them', p.object);
  out = replaceTokenAll(out, 'their', p.possAdj);
  out = replaceTokenAll(out, 'theirs', p.poss);
  out = replaceTokenAll(out, 'themself', p.refl);
  out = replaceTokenAll(out, 'is_are', p.be);
  out = replaceTokenAll(out, 'has_have', p.have);
  out = replaceTokenAll(out, 'does_do', p.do);
  return out;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { to, parentName, studentFirstName, subjectName, strandName, lesson, body, year, topic, tutorName, contactPhone, pronouns, gender } = req.body || {};
  if (!to || !studentFirstName || !subjectName || !strandName || !lesson || !body) {
    return res.status(400).json({ error: 'Missing fields' });
  }

  const user = process.env.MAIL_USER;
  const pass = process.env.MAIL_PASS;
  if (!user || !pass) return res.status(500).json({ error: 'MAIL_USER/MAIL_PASS not configured' });

  const replyTo = process.env.REPLY_TO || user;
  const num = String(lesson).replace(/[^0-9]/g, '') || String(lesson);
  const subject = `${studentFirstName} – ${subjectName} • ${strandName} • Lesson ${num}`;

  // Server-side safety: apply token substitution again
  const p = resolvePronounSet(pronouns, gender);
  const substituted = applySubstitutions(body || '', { name: studentFirstName, topic, p });

  const lines = substituted.split(/\r?\n/);
  const ensureLine = (label, value) => { if (!value) return; const present = lines.some(l => l.toLowerCase().includes(label.toLowerCase())); if (!present) lines.splice(lines.length, 0, `${label}: ${value}`); };
  if (year) ensureLine('Year focus', year);
  if (tutorName) ensureLine('Tutor', tutorName);
  const hasKindRegards = lines.some(l => l.toLowerCase().includes('kind regards'));
  if (!hasKindRegards) { lines.push('', 'Kind regards,', 'Success Tutoring Parramatta'); }
  else { const idx = lines.findIndex(l => l.toLowerCase().includes('kind regards')); if (idx >= 0 && (idx+1>=lines.length || !/success tutoring parramatta/i.test(lines[idx+1]))) lines.splice(idx+1, 0, 'Success Tutoring Parramatta'); }
  if (contactPhone) { const phoneLine = `If you have any queries, feel free to contact us on ${contactPhone}.`; if (!lines.some(l => l.includes(contactPhone))) lines.push(phoneLine); }
  const finalBody = lines.join('\n');

  try {
    const transporter = nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
    const result = await transporter.sendMail({ from: user, to, replyTo, subject, text: finalBody });
    res.status(200).json({ ok: true, id: result.messageId });
  } catch (e) {
    console.error('Mailer error', e);
    res.status(500).json({ error: 'Failed to send email' });
  }
}
