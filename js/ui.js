var msgTimer, zoom = 1;

function ico(name) {
  var w = document.createElement('span');
  w.innerHTML = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="' + PATHS[name] + '"/></svg>';
  return w.firstChild;
}
function el(tag, attrs, kids) {
  var n = document.createElement(tag);
  Object.keys(attrs || {}).forEach(function (k) { if (k in n) n[k] = attrs[k]; else n.setAttribute(k, attrs[k]); });
  [].concat(kids == null ? [] : kids).forEach(function (c) { if (c != null && c !== false) n.append(c); });
  return n;
}
function div(cls, kids) { return el('div', { className: cls }, kids); }
function btn(text, fn, cls) { return el('button', { type: 'button', className: cls == null ? 'btn' : cls, onclick: fn }, text); }
function ib(name, text, fn, cls) { var b = btn(text, fn, cls); b.prepend(ico(name)); return b; }
function pill(text, kind) { return el('span', { className: 'pill ' + (kind || '') }, text); }
function field(label, type) {
  var input = el('input', { type: type || 'text' });
  return { input: input, node: el('label', { className: 'field' }, [label, input]) };
}
function tick(label, on, change) {
  var mark = el('i', {}, on ? '✓' : ''), b = btn([mark, el('span', {}, label)], function () { set(!b.on); }, 'tick' + (on ? ' on' : ''));
  b.on = !!on;
  function set(v) { b.on = v; b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); mark.textContent = v ? '✓' : ''; if (change) change(v); }
  b.set = set; b.setAttribute('aria-pressed', !!on);
  return b;
}

function greetingWord() {
  var h = new Date().getHours();
  if (h >= 5 && h < 12) return 'בוקר טוב';
  if (h >= 12 && h < 17) return 'צהריים טובים';
  if (h >= 17 && h < 22) return 'ערב טוב';
  return 'לילה טוב';
}

function say(t) {
  var m = document.getElementById('msg'); clearTimeout(msgTimer);
  m.textContent = t || ''; m.hidden = !t;
  if (t) msgTimer = setTimeout(function () { m.hidden = true; }, 4500);
}
function date(iso) { return new Date(iso + 'T00:00:00Z'); }
function longDate(iso) { return 'יום ' + DAYS[date(iso).getUTCDay()] + ', ' + Number(iso.slice(8)) + ' ב' + MONTHS[Number(iso.slice(5, 7)) - 1]; }
function close() { document.getElementById('sheet').replaceChildren(); }
function sheet(title, kids) {
  var box = div('sheet', [div('row', [el('h2', { className: 'grow' }, title), btn('✕', close, 'arrow')])].concat(kids));
  box.setAttribute('role', 'dialog');
  document.getElementById('sheet').replaceChildren(el('div', { className: 'veil', onclick: function (e) { if (e.target === e.currentTarget) close(); } }, box));
}

function twoStepNotice() {
  return div('explain-box', [
    el('strong', {}, 'איך עובד תהליך האישור בבניין?'),
    div('explain-step', [el('span', { className: 'step-num' }, '1'), el('span', {}, 'אישור ראשוני לזיהוי הדייר — הוועד מאמת שאתה גר בבניין 3.')]),
    div('explain-step', [el('span', { className: 'step-num' }, '2'), el('span', {}, 'אישור לשימוש בחדר הדיירים — ניתן בנפרד לכל שריון תאריך.')])
  ]);
}
function rulesCards() {
  return RULES_GROUPS.map(function (group) {
    return div('card', [
      el('h3', { style: 'color:var(--accent);margin-bottom:4px' }, group.title),
      div('', group.items.map(function (item) {
        return div('row', { style: 'align-items:flex-start;gap:8px;margin-bottom:6px' }, [
          el('span', { style: 'color:var(--accent);font-weight:700' }, '•'),
          el('span', { style: 'font-size:14px' }, item)
        ]);
      }))
    ]);
  });
}
document.getElementById('a11y-fab').onclick = function () {
  sheet('נגישות ותצוגה', [
    btn('הגדלת טקסט (' + Math.round(zoom * 100) + '%)', function () {
      zoom = zoom >= 1.4 ? 1 : zoom + 0.15;
      document.getElementById('app').style.zoom = zoom;
      say('גודל טקסט עודכן ל-' + Math.round(zoom * 100) + '%');
      close();
    }, 'btn soft'),
    btn('ניגודיות גבוהה (הפעלה/כיבוי)', function () {
      document.documentElement.classList.toggle('hc');
      close();
    }, 'btn soft'),
    div('explain-box', [
      el('strong', {}, 'הצהרת נגישות'),
      div('muted', 'מטרתנו לעמוד בתקן ישראלי ת״י 5568 ברמה AA. ניתן להגדיל טקסט, להפעיל ניגודיות גבוהה ולנווט באמצעות מקלדת.\nלפניות בנושא נגישות: ועד בית מומנט בת ים בניין 3.')
    ])
  ]);
};