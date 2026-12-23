/* =========================================
   עמודי מנהלת / ועד הבניין (Manager Views & Actions)
   ========================================= */

function managerHome() {
  var waitBooks = S.bookings.filter(function (b) { return b.status === 'requested'; });
  var activeBooks = S.bookings.filter(function (b) { return b.status === 'approved' || b.status === 'inuse'; });
  var unreturned = S.bookings.filter(function (b) { return b.checkStatus === 'received' || b.checkStatus === 'held'; });
  var newRes = S.residents.filter(function (r) { return r.status === 'pending'; });

  var kpis = div('kpi-grid', [
    btn([el('b', {}, String(waitBooks.length)), el('span', {}, 'ממתינים לאישור חדר')], function () { filter = ['requested']; go('mine'); }, 'kpi wait'),
    btn([el('b', {}, String(activeBooks.length)), el('span', {}, 'שריונים פעילים')], function () { filter = ['approved', 'inuse']; go('mine'); }, 'kpi ok'),
    btn([el('b', {}, String(unreturned.length)), el('span', {}, 'צ׳קים אצל הוועד')], function () { filter = null; go('mine'); }, 'kpi bad'),
    btn([el('b', {}, String(newRes.length)), el('span', {}, 'דיירים לאישור זיהוי')], function () { resFilter = 'pending'; go('res'); }, 'kpi')
  ]);

  var cards = [];
  newRes.forEach(function (r) {
    cards.push(div('card', [
      div('row', [div('grow', [el('h3', {}, r.name + ' · דירה ' + r.apt), div('muted', 'שלב 1: אישור ראשוני לזיהוי הדייר')]), pill('חדש', 'wait')]),
      div('row', [
        ib('check', 'אישור זיהוי דייר', function () { act('setResident', { id: r.id, status: 'approved' }, r.name + ' אושר/ה כדייר בבניין.'); }, 'btn small'),
        btn('חסימה', function () { act('setResident', { id: r.id, status: 'blocked' }, 'נדחה.'); }, 'btn soft small')
      ])
    ]));
  });
  waitBooks.forEach(function (b) { cards.push(managerBookingCard(b)); });

  return [
    hero(greetingWord() + ', ' + S.me.name, 'ניהול שריונים, דיירים וצ׳קים'),
    div('body', [kpis, cards.length ? div('', cards) : div('card empty', [el('h3', {}, 'אין משימות פתוחות'), div('muted', 'כל הבקשות מטופלות.')])])
  ];
}

function managerBookingsView() {
  var list = S.bookings.filter(function (b) { return !filter || filter.indexOf(b.status) >= 0; });
  return [
    hero('ניהול שריונים', list.length + ' רשומות במערכת'),
    div('body', list.length ? list.map(managerBookingCard) : div('card empty', [el('h3', {}, 'אין שריונים תואמים')]))
  ];
}

function managerResidentsView() {
  var search = el('input', { placeholder: 'חיפוש לפי שם או דירה...', oninput: function () { draw(search.value.trim()); } });
  var filters = div('chips', [['all', 'הכל'], ['pending', 'ממתינים לזיהוי'], ['approved', 'מאושרים'], ['blocked', 'חסומים']].map(function (f) {
    return btn(f[1], function () { resFilter = f[0]; render(); }, resFilter === f[0] ? 'on' : '');
  }));
  var list = div('card', []);
  function draw(q) {
    var items = S.residents.filter(function (r) {
      return (resFilter === 'all' || r.status === resFilter) && (!q || r.name.indexOf(q) >= 0 || r.apt === q);
    });
    list.replaceChildren.apply(list, items.length ? items.map(function (r) {
      var st = { pending: ['ממתין לזיהוי', 'wait'], approved: ['מאושר', 'ok'], blocked: ['חסום', 'bad'] }[r.status];
      return div('opt', [
        div('grow', [el('h3', {}, 'דירה ' + r.apt + ' · ' + r.name), div('muted', r.phone)]),
        pill(st[0], st[1]),
        el('a', { className: 'arrow', href: 'tel:' + r.phone, title: 'חיוג' }, ico('phone'))
      ]);
    }) : [div('muted', 'לא נמצאו דיירים')]);
  }
  draw('');
  return [hero('דיירי הבניין', S.residents.length + ' רשומים במערכת'), div('body', [search, filters, list])];
}

function managerDaySheet(iso) {
  var list = S.bookings.filter(function (b) { return b.date === iso && active(b); });
  if (!list.length) {
    return sheet(longDate(iso), [div('muted', 'אין בקשות או שריונים לתאריך זה.')]);
  }
  sheet(longDate(iso), list.map(function (b) {
    return div('card', [
      div('row', [
        div('grow', [
          el('h3', {}, b.name + ' · דירה ' + b.apt),
          div('muted', SLOT[b.slot] + (b.purpose ? ' · ' + b.purpose : ''))
        ]),
        statusPill(b)
      ]),
      btn('ניהול ואישור הבקשה', function () { managerDetails(b); }, 'btn small')
    ]);
  }));
}

function managerCalendarView() {
  return [
    hero('יומן שריונים', 'לחצו על יום ביומן כדי לראות מי מבקש את החדר'),
    div('body', [calendar()])
  ];
}
function managerBookingCard(b) {
  return div('card', [
    div('row', [
      div('date', [el('b', {}, String(Number(b.date.slice(8)))), el('span', {}, MONTHS[Number(b.date.slice(5, 7)) - 1])]),
      div('grow', [
        el('h3', {}, b.name + ' · דירה ' + b.apt),
        div('muted', SLOT[b.slot] + (b.purpose ? ' · ' + b.purpose : '') + ' · צ׳ק: ' + CHECK[b.checkStatus])
      ]),
      statusPill(b)
    ]),
    btn('ניהול ופעולות', function () { managerDetails(b); }, 'btn soft small')
  ]);
}

function managerDetails(b) {
  var kids = [
    div('row', [div('grow', el('h3', {}, longDate(b.date) + ' · ' + SLOT[b.slot])), statusPill(b)]),
    div('muted',
      'דייר: ' + b.name + ' (דירה ' + b.apt + ' · ' + b.phone + ')' +
      '\nמטרת השימוש: ' + (b.purpose || 'לא צוינה') +
      '\nסטטוס צ׳ק פיקדון: ' + CHECK[b.checkStatus] + (b.checkNo ? ' (' + b.checkNo + ')' : '')
    )
  ];

  if (b.residentSig || b.managerSig) {
    kids.push(div('explain-box', [
      el('strong', {}, 'חתימות הצדדים על הנהלים'),
      div('row', [
        div('grow', [
          div('muted', 'חתימת הדייר'),
          b.residentSig ? el('img', { src: b.residentSig, style: 'width:100%;height:60px;object-fit:contain;background:#fff;border:1px solid #cbd5e1;border-radius:8px' }) : div('muted', 'לא נחתם')
        ]),
        div('grow', [
          div('muted', 'חתימת מנהל הוועד'),
          b.managerSig ? el('img', { src: b.managerSig, style: 'width:100%;height:60px;object-fit:contain;background:#fff;border:1px solid #cbd5e1;border-radius:8px' }) : div('muted', 'טרם נחתם')
        ])
      ])
    ]));
  }

  if (b.status === 'requested') {
    var mgrPad = pad();
    kids.push(
      el('h3', { style: 'margin-top:4px' }, 'חתימת מנהל הוועד לאישור השימוש בחדר'),
      mgrPad.node,
      btn('ניקוי חתימה', mgrPad.clear, 'btn soft small'),
      ib('check', 'אישור וחתימה לשימוש בחדר הדיירים', function () {
        if (!mgrPad.value()) return say('יש לחתום כנציג הוועד לפני האישור');
        act('approve', { id: b.id, managerSig: mgrPad.value() }, 'השריון אושר ונחתם על ידי שני הצדדים.');
      }),
      btn('דחיית הבקשה', function () { act('reject', { id: b.id }, 'הבקשה נדחתה.'); }, 'btn soft')
    );
  }

  if (b.status === 'approved') kids.push(ib('key', 'מסירת החדר וחתימה', function () { formSheet(b, 'handover'); }));
  if (b.status === 'inuse') kids.push(ib('back', 'קבלת החדר בחזרה', function () { formSheet(b, 'return'); }));
  if (b.status !== 'rejected') kids.push(ib('cheque', 'עדכון צ׳ק פיקדון', function () { checkSheet(b); }, 'btn soft'));
  if ((b.status === 'requested' || b.status === 'approved') && b.date >= S.today) {
    kids.push(btn('ביטול שריון', function () { act('cancel', { id: b.id }, 'השריון בוטל.'); }, 'btn danger'));
  }
  sheet('ניהול שריון', kids);
}

function checkSheet(b) {
  var no = field('מספר צ׳ק'); no.input.value = b.checkNo || '';
  sheet('צ׳ק פיקדון · דירה ' + b.apt, [no.node].concat(['received', 'returned', 'held', 'pending'].map(function (k) {
    var label = { received: 'התקבל', returned: 'הוחזר', held: 'מעוכב לבירור', pending: 'ממתין' }[k];
    return btn(label, function () { act('setCheck', { id: b.id, checkStatus: k, checkNo: no.input.value }, 'סטטוס הצ׳ק עודכן.'); }, k === b.checkStatus ? 'btn' : 'btn soft');
  })));
}

function pad() {
  var c = el('canvas', { width: 400, height: 150 }), x = c.getContext('2d'), down = false, signed = false;
  x.lineWidth = 2.5; x.lineCap = 'round'; x.strokeStyle = '#0f172a';
  function pos(e) { var r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; }
  c.onpointerdown = function (e) { down = true; c.setPointerCapture(e.pointerId); x.beginPath(); x.moveTo.apply(x, pos(e)); };
  c.onpointermove = function (e) { if (down) { x.lineTo.apply(x, pos(e)); x.stroke(); signed = true; } };
  c.onpointerup = c.onpointercancel = function () { down = false; };
  return { node: c, value: function () { return signed ? c.toDataURL('image/png') : ''; }, clear: function () { x.clearRect(0, 0, c.width, c.height); signed = false; } };
}

function formSheet(b, type) {
  var title = type === 'handover' ? 'טופס מסירת חדר' : 'טופס החזרת חדר';
  var ticks = ITEMS.map(function (t) { return tick(t); });
  var notes = el('textarea', { placeholder: 'הערות או ליקויים', rows: 2 });
  var r = pad(), m = pad();
  var barFill = el('div', { style: 'width:33%' });
  var step = 0, heading = el('h3', {});
  var p0 = div('', [btn('סימון הכל כתקין', function () { ticks.forEach(function (t) { t.set(true); }); }, 'btn soft')].concat(ticks, [notes]));
  var p1 = div('', [div('muted', 'חתימת הדייר: ' + b.name), r.node, btn('ניקוי', r.clear, 'btn soft')]);
  var p2 = div('', [div('muted', 'חתימת מנהלת הוועד'), m.node, btn('ניקוי', m.clear, 'btn soft')]);
  [p0, p1, p2].forEach(function (p) { p.style.cssText = 'display:flex;flex-direction:column;gap:8px'; });
  var back = btn('חזרה', function () { show(step - 1); }, 'btn soft');
  var next = btn('המשך', function () {
    if (step === 1 && !r.value()) return say('חסרה חתימת דייר');
    if (step < 2) return show(step + 1);
    var items = ITEMS.map(function (t, i) { return (ticks[i].on ? '✓ ' : '✗ ') + t; }).join('\n');
    act('sign', { id: b.id, type: type, items: items, notes: notes.value, residentName: b.name, residentSig: r.value(), managerSig: m.value() }, 'הטופס נשמר בהצלחה.');
  });
  function show(n) {
    step = n; barFill.style.width = ((n + 1) * 33.3) + '%';
    heading.textContent = 'שלב ' + (n + 1) + ' מתוך 3 · ' + ['בדיקת החדר', 'חתימת דייר', 'חתימת ועד'][n];
    p0.style.display = n === 0 ? 'flex' : 'none'; p1.style.display = n === 1 ? 'flex' : 'none'; p2.style.display = n === 2 ? 'flex' : 'none';
    back.style.display = n ? '' : 'none'; next.textContent = n === 2 ? 'אישור ושמירה' : 'המשך';
  }
  show(0);
  sheet(title, [div('form-bar', barFill), heading, p0, p1, p2, next, back]);
}

function managerTabs() {
  return [
    ['home', 'ניהול', 'home'],
    ['cal', 'יומן', 'cal'],
    ['mine', 'שריונים', 'list'],
    ['res', 'דיירים', 'users'],
    ['rules', 'נהלים', 'book']
  ];
}