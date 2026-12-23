const { randomBytes, createHash } = require('node:crypto');
const QRCode = require('qrcode');

const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const hashToken = token => createHash('sha256').update(token).digest('hex');
const newToken = () => randomBytes(32).toString('base64url');
const safePath = path => typeof path === 'string' && /^\/(activity|council|plan)\/[a-zA-Z0-9-]+$/.test(path) ? path : null;
const labels = { open: 'You’re invited', full: 'This Beacon is full', closed: 'New responses are closed', cancelled: 'This Beacon was cancelled', ended: 'This Beacon has ended', unavailable: 'Invitation unavailable' };
const responseLabel = value => ({ requested: 'Pending organizer approval', going: 'Going', interested: 'Interested', declined: 'Declined' })[value] || '';
const unavailable = () => ({ state: 'unavailable' });

function dateRange(data) {
  if (!data.starts_at || !data.ends_at) return '';
  try {
    const format = new Intl.DateTimeFormat('en-US', {
      weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
      hour: 'numeric', minute: '2-digit', timeZoneName: 'short', timeZone: data.timezone || 'UTC',
    });
    return format.formatRange(new Date(data.starts_at), new Date(data.ends_at));
  } catch { return ''; }
}

const iconPaths = {
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  location: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  app: '<path d="M13 5h6v6m0-6-9 9M13 19H5V5h4m10 10v4h-4"/>',
  person: '<circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  qr: '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="3" width="6" height="6" rx="1"/><rect x="3" y="15" width="6" height="6" rx="1"/><path d="M15 15h2v2h4m0-2v-2m-6 8h3m3-1v1"/>',
};

function invitationIcon(name) {
  return `<svg class="invitation-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${iconPaths[name]}</svg>`;
}

function renderPage(data, { origin, token, nonce, target = null }) {
  const available = data.state && data.state !== 'unavailable';
  const title = available ? data.title : 'Invitation unavailable';
  const planningKind = available ? ({ping:'Interest Ping',time:'Find a Time',vote:'Vote',draw:'Random Draw'})[data.kind] : null;
  const base = `${origin}/g/${token}`;
  const query = target ? `?target=${encodeURIComponent(target)}` : '';
  const resource = name => `${base}/${name}${query}`;
  const desc = available ? data.description || 'An invitation from Squad Beacon.' : 'This invitation may have expired or been disabled. Ask the organizer for a new link.';
  const when = available ? dateRange(data) : '';
  const canRespond = available && data.access === 'participate' && ['beacon','ping','vote','time'].includes(data.kind) && !['cancelled', 'ended'].includes(data.state) && (data.kind === 'beacon' || data.state === 'open');
  const appPath = available ? safePath(data.app_path) : null;
  const capacity = data.capacity_limit != null && available ? `<p class="muted">${escape(data.seat_count)} / ${escape(data.capacity_limit)} confirmed places</p>` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><title>${escape(title)} · Squad Beacon</title>
<meta name="description" content="${escape(desc)}"><meta property="og:type" content="website"><meta property="og:site_name" content="Squad Beacon"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(desc)}">${available ? `<meta property="og:image" content="${escape(resource('card.png'))}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">` : ''}<meta name="twitter:card" content="summary_large_image">
<style nonce="${nonce}">${styles}${planningStyles}${invitationStyles}</style></head><body><main><header><span class="mark" aria-hidden="true">◉</span><span>Squad Beacon</span></header><article aria-labelledby="title"${planningKind ? ' class="planning-invitation"' : ''}><p class="eyebrow">${escape(planningKind || labels[data.state] || 'You’re invited')}</p><h1 id="title">${escape(title)}</h1>${when || (available && data.area_label) ? `<div class="invitation-meta">${when ? `<p class="time icon-row">${invitationIcon('calendar')}<span>${escape(when)}</span></p>` : ''}${data.area_label ? `<p class="muted icon-row">${invitationIcon('location')}<span>${escape(data.area_label)}</span></p>` : ''}</div>` : ''}<p class="description">${escape(desc)}</p>${capacity}
${data.response ? `<p class="confirmation" role="status">Your response: ${escape(responseLabel(data.response))}</p>` : ''}
${available ? planningReadOnly(data,base) : ''}
${canRespond ? `<section aria-label="Your response">${data.verified ? (data.kind === 'beacon' ? responseForm(data) : planningForm(data)) : verificationForm()}<p id="feedback" role="status" aria-live="polite"></p></section>` : ''}
${available ? invitationLinks(data, { resource, appPath, origin, token, target }) : ''}
</article><p class="privacy">Your response is shared with the organizer. This invitation does not join a Squad or share your location.</p>${data.verified ? '<button class="quiet" id="sign-out" type="button">Sign out of guest access</button>' : ''}</main><script nonce="${nonce}" src="/api/guest?asset=client"></script></body></html>`;
}

function invitationLinks(data, { resource, appPath, origin, token, target }) {
  const cancelled = data.state === 'cancelled' || data.status === 'cancelled';
  const calendar = data.kind === 'beacon' && data.starts_at && !cancelled && data.state !== 'ended'
    ? `<div class="calendar-links"><a class="secondary" href="${escape(resource('calendar.ics'))}">${invitationIcon('calendar')}<span>Add to calendar</span></a><a class="quiet icon-row" href="${escape(googleCalendar(data))}">${invitationIcon('app')}<span>Google Calendar</span></a></div>` : '';
  const app = appPath ? `<a class="quiet icon-row" href="${escape(origin + appPath)}">${invitationIcon('app')}<span>Open in Squad Beacon</span></a>` : '';
  const claim = data.verified && (data.response || data.saved)
    ? `<a class="quiet icon-row" href="${escape(`${origin}/guest-claim?invitation=${token}${target ? `&target=${target}` : ''}`)}">${invitationIcon('person')}<span>Keep responses when you join</span></a>` : '';
  const flyer = cancelled ? '' : `<a class="quiet icon-row" href="${escape(resource('flyer.svg'))}">${invitationIcon('qr')}<span>Download QR invitation</span></a>`;
  const otherLinks = app + claim + flyer;
  return calendar || otherLinks
    ? `<footer aria-label="Invitation links">${calendar}${otherLinks ? `<div class="invitation-links">${otherLinks}</div>` : ''}</footer>`
    : '';
}

function planningReadOnly(data,base) {
  const when = value => { try { return new Date(value).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:data.timezone || 'UTC'}); } catch { return ''; } };
  let html = data.deadline_at && data.state === 'open' ? `<p class="muted">Respond by ${escape(when(data.deadline_at))} (${escape(data.timezone || 'UTC')})</p>` : '';
  if (['ping','vote','time','draw'].includes(data.kind) && data.state !== 'open') html += `<p class="muted">${escape(labels[data.state] || 'Responses closed')}</p>`;
  if(data.note) html += `<blockquote class="confirmation">${escape(data.note)}</blockquote><p class="muted">This selected text snapshot expires ${escape(when(data.expires_at))}.</p>`;
  if(data.kind === 'plan') html += `<ol class="stops">${(data.stops || []).map(stop=>`<li><h2>${escape(stop.title)}</h2>${stop.starts_at ? `<p>${escape(when(stop.starts_at))}</p>` : ''}${stop.target ? `<a class="secondary" href="${escape(`${base}?target=${stop.target}`)}">View shared stop</a>` : ''}</li>`).join('')}</ol>`;
  if(data.kind === 'draw') html += `<h2>Approved options</h2><ul>${(data.options || []).map(option=>`<li>${escape(option.title)}${option.id === data.winner_proposal_id ? ' · Selected by the organizer’s Draw' : ''}</li>`).join('')}</ul><p class="muted">Only the organizer can run or finalize this Draw.</p>`;
  if(data.saved && !['beacon','draw','plan','status'].includes(data.kind)) html += `<p class="confirmation" role="status">Your ${data.kind === 'time' ? 'availability' : data.kind === 'ping' ? 'response' : 'vote'} is saved${data.saved.response ? `: ${escape(data.saved.response)}` : ''}.</p>`;
  if(data.result_target) html += `<a class="secondary" href="${escape(`${base}?target=${data.result_target}`)}">View resulting Beacon</a><p class="muted">A planning response does not mean you are Going. Review the Beacon to RSVP.</p>`;
  else if(data.status === 'resolved') html += '<p class="muted">The decision is resolved. Its resulting Beacon is not shared externally.</p>';
  return html;
}

function planningForm(data) {
  const saved = data.saved || {};
  let fields = '';
  if(data.kind === 'ping') fields = `<label for="ping-response">Your response</label><select id="ping-response" name="response">${['interested','maybe','pass'].map(value=>`<option value="${value}" ${saved.response === value ? 'selected' : ''}>${value[0].toUpperCase()+value.slice(1)}</option>`).join('')}</select><fieldset class="date-parts" id="availability"><legend>Available after · optional, local time</legend><div>
  <select id="after-year" aria-label="Available year"></select><select id="after-month" aria-label="Available month"></select><select id="after-day" aria-label="Available day"></select>
  <select id="after-hour" aria-label="Available hour"></select><select id="after-minute" aria-label="Available minute"></select></div><button type="button" class="quiet" id="clear-availability">Clear time</button></fieldset><input id="available-after" name="available_after" type="hidden" data-saved="${escape(saved.available_after || '')}"><p class="muted">Availability preferences apply only to Interested. This does not automatically RSVP to a Beacon.</p>`;
  if(data.kind === 'vote') fields = `<fieldset><legend>${data.vote_method === 'approval' ? 'Choose all options that work' : 'Choose one approved option'}</legend>${(data.options || []).map(option=>`<label class="choice"><input type="${data.vote_method === 'approval' ? 'checkbox' : 'radio'}" name="${data.vote_method === 'approval' ? 'proposal_ids' : 'proposal_id'}" value="${escape(option.id)}" ${(saved.proposal_ids || [saved.proposal_id]).includes(option.id) ? 'checked' : ''}>${escape(option.title)}<span class="muted">${escape(dateRange(option))}</span></label>`).join('')}${data.vote_method === 'approval' ? `<label class="choice"><input type="checkbox" name="none_work" ${saved.none_work ? 'checked' : ''}>None work</label>` : ''}</fieldset>`;
  if(data.kind === 'time') fields = `${saved.slots_revision && saved.slots_revision !== data.slots_revision ? '<p class="confirmation">Proposed times changed. Review the current slots before saving.</p>' : ''}${(data.slots || []).map(slot=>`<fieldset class="time-choices"><legend>${escape(dateRange(slot))}</legend>${['yes','maybe','no'].map(answer=>`<label class="choice"><input type="radio" name="slot:${escape(slot.id)}" value="${answer}" ${saved.slots_revision === data.slots_revision && saved.answers?.[slot.id] === answer ? 'checked' : ''}>${answer[0].toUpperCase()+answer.slice(1)}</label>`).join('')}</fieldset>`).join('')}<label class="choice"><input type="checkbox" name="none_work" ${saved.none_work && saved.slots_revision === data.slots_revision ? 'checked' : ''}>None of these times work</label><p class="muted">Unanswered slots remain unanswered.</p>`;
  return `<form id="planning-form" data-kind="${escape(data.kind)}" data-method="${escape(data.vote_method)}" data-revision="${escape(data.slots_revision)}">${fields}<button type="submit">Save ${data.kind === 'vote' ? 'vote' : data.kind === 'time' ? 'availability' : 'response'}</button></form>`;
}

function googleCalendar(data) {
  const compact = value => new Date(value).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
  const params=new URLSearchParams({action:'TEMPLATE',text:data.title,dates:`${compact(data.starts_at)}/${compact(data.ends_at)}`,details:data.description || '',location:data.area_label || '',ctz:data.timezone || 'UTC'});
  return `https://calendar.google.com/calendar/render?${params}`;
}

function responseForm(data) {
  const disabled = data.state === 'full' && !['going', 'requested'].includes(data.response);
  const selected = data.response === 'requested' ? 'going' : data.response;
  const choices = [['going', 'Going'], ['interested', 'Interested'], ['declined', 'Decline']];
  const buttons = choices.map(([value, label]) =>
    `<button type="submit" name="status" value="${value}"${value === 'going' && disabled ? ' disabled' : ''} aria-pressed="${selected === value}">${label}</button>`).join('');
  return `<form id="response-form"><h2>Your response</h2><div class="responses">${buttons}</div>${data.approval_required ? '<p class="muted">Going requires organizer approval.</p>' : ''}</form>`;
}

function verificationForm() {
  return `<form id="email-form"><h2>Join the plan</h2><p class="muted">Verify your email to respond. No app or password needed.</p><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" maxlength="254" required><button type="submit">Email a verification code</button></form>
<form id="verify-form" hidden><h2>Check your email</h2><label for="code">Verification code</label><input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" maxlength="10" required><fieldset class="guest-details">
  <legend>Guest details</legend>
  <label for="name">Name the organizer will see</label>
  <input id="name" name="name" autocomplete="name" aria-describedby="guest-name-hint" maxlength="80" required>
  <p class="muted form-note" id="guest-name-hint">Use the name you go by.</p>
  <fieldset class="date-parts"><legend>Date of birth</legend>
  <div><select id="birth-year" aria-label="Birth year" autocomplete="bday-year" aria-describedby="guest-birth-hint" required></select>
  <select id="birth-month" aria-label="Birth month" autocomplete="bday-month" required></select>
  <select id="birth-day" aria-label="Birth day" autocomplete="bday-day" required></select></div>
  <input id="birth" name="birth" type="hidden"></fieldset>
  <p class="muted form-note" id="guest-birth-hint">We use your birth date to check that you’re 16 or older. It stays private.</p>
</fieldset><button type="submit">Verify and continue</button><button class="quiet" type="button" id="change-email">Use another email</button></form>`;
}

const styles = `
  :root{
    color-scheme:light dark;
    --bg:#f1f3f8;--surface:#fff;--raised:#f5f3ff;--ink:#202b40;--muted:#505d76;
    --line:#d4dae6;--border-strong:#7886a3;--primary:#4f52a6;--on-primary:#fff;
    --focus:#4457b4;--danger:#a72e44;--wash:#eae7ff;--ring:#7474c619;--shadow:#26345617;
  }
  @media(prefers-color-scheme:dark){
    :root{
      --bg:#111827;--surface:#1a2234;--raised:#252940;--ink:#eef1fc;--muted:#bec7db;
      --line:#38435c;--border-strong:#7484a1;--primary:#bdc4ff;--on-primary:#1b2443;
      --focus:#b8caff;--danger:#ffacb7;--wash:#303150;--ring:#b7b8ff18;--shadow:#080e1b70;
    }
  }
  *{box-sizing:border-box}
  body{margin:0;background:radial-gradient(ellipse at 65% 0,var(--wash),transparent 36rem) var(--bg);color:var(--ink);font:1rem/1.55 system-ui,-apple-system,sans-serif}
  main{max-width:640px;padding:32px 20px 44px;margin:auto}
  header{display:flex;align-items:center;gap:10px;font-weight:700;margin:0 0 24px}
  .mark{display:grid;place-items:center;width:34px;height:34px;border-radius:11px;background:var(--raised);color:var(--primary);font-size:23px}
  article{
    background:radial-gradient(circle at calc(100% - 16px) 16px,transparent 0 28px,var(--ring) 29px 30px,transparent 31px 48px,var(--ring) 49px 50px,transparent 51px),
      radial-gradient(ellipse at 100% 0,var(--wash),transparent 14rem) var(--surface);
    border:1px solid var(--line);border-radius:28px;padding:32px;box-shadow:0 12px 44px var(--shadow);
  }
  .eyebrow{text-transform:uppercase;letter-spacing:.1em;font-size:.75rem;font-weight:750;color:var(--primary)}
  h1{font-size:clamp(1.75rem,7vw,2.625rem);line-height:1.15;letter-spacing:-.035em;margin:16px 0 24px;overflow-wrap:anywhere}
  h2{font-size:1.3125rem;line-height:1.3}
  .description{white-space:pre-wrap;overflow-wrap:anywhere}
  .time{font-weight:600}
  .muted,.privacy{color:var(--muted);font-size:.875rem}
  .privacy{padding:0 12px}
  section{border-top:1px solid var(--line);margin-top:28px;padding-top:12px}
  label{display:block;font-weight:600;font-size:.875rem;margin:16px 0 6px}
  .date-parts{border:0;margin:12px 0 0;padding:0;min-width:0}.date-parts div{display:flex;gap:6px;flex-wrap:wrap}.date-parts legend{padding:0 0 6px}.date-parts select{flex:1 1 27%;min-width:70px;padding:6px}
  input,select{width:100%;min-height:48px;border:1px solid var(--border-strong);border-radius:12px;padding:10px 12px;font:inherit;background:var(--surface);color:var(--ink)}
  button,.secondary{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:12px 18px;border-radius:14px;font:600 .9375rem/1.4 system-ui;cursor:pointer;text-decoration:none;border:1px solid var(--primary);background:var(--primary);color:var(--on-primary)}
  form>button{margin-top:18px;width:100%}
  .secondary{background:var(--surface);color:var(--primary);border-color:var(--line)}
  .responses{display:flex;flex-wrap:wrap;gap:8px}
  .responses button{flex:1;background:var(--surface);color:var(--ink);border-color:var(--line)}
  .responses button[aria-pressed=true]{background:var(--primary);color:var(--on-primary);border-color:var(--primary)}
  .quiet{display:inline-block;border:0;background:none;color:var(--muted);font:inherit;font-size:.875rem;padding:12px 0;cursor:pointer}
  .confirmation{background:var(--raised);border-inline-start:3px solid var(--primary);padding:14px 16px;border-radius:12px;font-weight:600}
  footer{display:grid;gap:10px;margin-top:24px;padding-top:16px;border-top:1px solid var(--line)}
  .calendar-links{display:flex;align-items:center;flex-wrap:wrap;gap:4px 14px}
  footer .quiet{min-height:44px;text-underline-offset:3px}
  button:disabled{opacity:.55;cursor:default}
  :focus-visible{outline:3px solid var(--focus);outline-offset:3px}
  [hidden]{display:none!important}
  #feedback{white-space:pre-wrap}
  #feedback[data-error=true]{color:var(--danger)}
  @media(max-width:420px){main{padding:22px 14px}article{padding:24px 20px;border-radius:22px}}
  @media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
`;

const planningStyles = `
  .planning-invitation h1{font-size:clamp(1.5rem,4vw,2rem);line-height:1.18;overflow-wrap:anywhere}
  .planning-invitation .eyebrow{letter-spacing:.035em;text-transform:none;color:var(--primary)}
  .planning-invitation fieldset{border:none;border-top:1px solid var(--line);border-radius:0;padding:8px 0 0;margin:14px 0}
  .planning-invitation legend{padding:0 8px 0 0;overflow-wrap:anywhere;max-width:100%}
  .planning-invitation .choice{min-width:0;overflow-wrap:anywhere}
  .planning-invitation .choice input{flex:none}
  .planning-invitation .time-choices{display:flex;flex-wrap:wrap;gap:6px}
  .planning-invitation .time-choices .choice{flex:1 1 auto;justify-content:center;padding:4px 7px;border-radius:9px;border:1px solid var(--line);min-height:44px}
  .planning-invitation .time-choices .choice:has(input:checked){background:var(--raised);border-color:var(--primary)}
  fieldset{min-width:0;border:1px solid var(--line);border-radius:16px;margin:18px 0;padding:14px}
  legend{font-weight:650;padding:0 6px}
  .choice{display:flex;align-items:center;flex-wrap:wrap;gap:10px;min-height:48px;font-weight:500}
  .choice input{width:20px;min-height:20px;height:20px;accent-color:var(--primary)}
  .choice .muted{flex-basis:100%;margin-left:30px}
  .stops{padding-left:20px}
  .stops li{padding:10px 0 24px;border-bottom:1px solid var(--line)}
  blockquote{white-space:pre-wrap;margin:20px 0}
`;

const invitationStyles = `
  .invitation-meta{display:grid;gap:8px;margin:0 0 16px}
  .invitation-meta p{margin:0}
  .invitation-icon{flex:none;color:var(--primary)}
  .icon-row{display:flex;align-items:center;gap:9px;min-width:0}
  .icon-row span,.calendar-links span{min-width:0;overflow-wrap:anywhere}
  .calendar-links .secondary{gap:8px}
  .invitation-links{display:grid;justify-items:start;gap:0}
  footer .icon-row{display:inline-flex;text-decoration:none}
  footer .icon-row span{text-decoration:underline}
  .guest-details{margin-bottom:0;background:var(--raised)}
  .guest-details label:first-of-type{margin-top:2px}
  .form-note{margin:6px 0 0}
`;

function ics(data) {
  if (data.kind !== 'beacon' || data.state === 'unavailable' || !data.calendar_id || !data.starts_at || !data.ends_at) return null;
  const date = value => new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const text = value => String(value || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r/g, '');
  // RFC 5545 folds by UTF-8 octets, never through a multibyte character.
  const fold = line => { const lines = []; let part = ''; let size = 0; for (const c of line) { const n = Buffer.byteLength(c); if (size + n > 75) { lines.push(part); part = ' '; size = 1; } part += c; size += n; } return [...lines, part].join('\r\n'); };
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Squad Beacon//Connections//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH','BEGIN:VEVENT',`UID:${data.calendar_id}@squadbeacon`,`DTSTAMP:${date(new Date())}`,`DTSTART:${date(data.starts_at)}`,`DTEND:${date(data.ends_at)}`,`SUMMARY:${text(data.title)}`,`DESCRIPTION:${text(data.description)}`,`LOCATION:${text(data.area_label)}`,`STATUS:${(data.state === 'cancelled' || data.status === 'cancelled') ? 'CANCELLED' : 'CONFIRMED'}`,'END:VEVENT','END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}

async function card(data, url, flyer = false) {
  const available = data.state !== 'unavailable';
  const title = available ? String(data.title).slice(0, 70) : 'Invitation unavailable';
  const qr = flyer && available ? await QRCode.toString(url, { type: 'svg', margin: 4, errorCorrectionLevel: 'M' }) : '';
  const width = flyer ? 22 : 32;
  const lines = title.match(new RegExp(`.{1,${width}}(?:\\s|$)|.{1,${width}}`, 'g')) || [title];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><defs><linearGradient id="beacon-glow" x1="0" x2="1" y1="1" y2="0" gradientUnits="objectBoundingBox"><stop stop-color="#151D31"/><stop offset="1" stop-color="#333A77"/></linearGradient></defs><rect width="1200" height="630" rx="32" fill="#EAE7FF"/><rect x="24" y="24" width="1152" height="582" rx="28" fill="url(#beacon-glow)"/><g fill="none" stroke="#B7B8FF" stroke-opacity=".19" stroke-width="2"><circle cx="1015" cy="291" r="156"/><circle cx="1015" cy="291" r="198"/></g><g fill="#fff" font-family="system-ui,sans-serif"><circle cx="83" cy="95" r="10" fill="none" stroke="#fff" stroke-width="2"/><circle cx="83" cy="95" r="5"/><text x="105" y="105" font-size="27">Squad Beacon</text>${lines.slice(0,3).map((line,i) => `<text x="72" y="${220+i*66}" font-size="52" font-weight="700">${escape(line.trim())}</text>`).join('')}<text x="72" y="535" font-size="24">${escape(flyer ? 'Scan to view your invitation' : 'Make plans. Show up together.')}</text></g>${qr ? `<svg x="845" y="185" width="260" height="260" viewBox="0 0 ${QRCode.create(url).modules.size+8} ${QRCode.create(url).modules.size+8}">${qr.replace(/^.*?<svg[^>]*>/s, '').replace(/<\/svg>\s*$/, '')}</svg>` : ''}</svg>`;
}

module.exports = { escape, hashToken, newToken, tokenPattern, safePath, unavailable, renderPage, ics, card };
