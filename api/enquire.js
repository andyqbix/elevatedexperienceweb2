// Vercel function: receives the Check Availability form and emails it to us through Resend.
// The key lives in Vercel (Settings > Environment Variables > RESEND_API_KEY), never in this repository.
const TO = 'hello@elevatedexperience.vip';
const FROM = 'Elevated eXperience website <website@elevatedexperience.vip>';

// Field name in the form -> [label in the email, maximum length, required]
const FIELDS = {
  name: ['Name', 120, true],
  email: ['Email', 160, true],
  organisation: ['Organisation / event', 160, false],
  eventDate: ['Event date', 80, true],
  location: ['Event location', 160, true],
  audience: ['Audience size', 80, true],
  engagement: ['Engagement type', 80, false],
  budget: ['Estimated speaker budget', 80, true],
  language: ['Preferred language', 80, false],
  source: ['How did you hear about us', 200, false],
  theme: ['Event theme and desired outcomes', 2000, false],
};

const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export async function POST(request) {
  // Only accept submissions made from our own pages
  const origin = request.headers.get('origin');
  let sameSite = false;
  try { sameSite = new URL(origin).host === (request.headers.get('x-forwarded-host') || request.headers.get('host')); } catch { /* missing or invalid origin */ }
  if (!sameSite) return reply(403, { ok: false });
  if (Number(request.headers.get('content-length')) > 20000) return reply(413, { ok: false });

  let data;
  try { data = await request.json(); } catch { return reply(400, { ok: false }); }
  if (!data || typeof data !== 'object') return reply(400, { ok: false });

  // Hidden field that people never see: if it is filled in, it is a robot. Say yes and send nothing.
  if (data.website) return reply(200, { ok: true });

  const values = {};
  for (const [key, [, max, required]] of Object.entries(FIELDS)) {
    let v = typeof data[key] === 'string' ? data[key].trim().slice(0, max) : '';
    if (key !== 'theme') v = v.replace(/[\r\n\t]+/g, ' ');
    if (required && !v) return reply(400, { ok: false });
    values[key] = v;
  }
  if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(values.email)) return reply(400, { ok: false });

  const text = Object.entries(FIELDS).filter(([k]) => values[k]).map(([k, [label]]) => `${label}: ${values[k]}`).join('\n')
    + '\n\nSent from the Check Availability form on elevatedexperience.vip. Press reply to answer them directly.';

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, to: [TO], reply_to: values.email, subject: `Check Availability: ${values.organisation || values.name}, ${values.eventDate}`, text }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) { console.error('Resend refused the enquiry email', res.status, (await res.text()).slice(0, 300)); return reply(502, { ok: false }); }
  } catch (err) { console.error('Could not reach Resend', err?.name); return reply(502, { ok: false }); }
  return reply(200, { ok: true });
}
