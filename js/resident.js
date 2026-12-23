/* =========================================
   עמודי דייר (Resident Views & Actions)
   ========================================= */

function residentMine() {
  return S.bookings
    .filter(function (b) { return b.mine; })
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
}

function residentHome() {
  var open_ = residentMine().filter(function (b) { return b.date >= S.today && active(b); });
  var approvedToday = open_.filter(function (b) {
    return b.date === S.today && (b.status === 'approved' || b.status === 'inuse');
  })[0];

  var greeting = div('landing-hero', [
    div('landing-meta', [
      el('span', { className: 'landing-tag' }, 'מומנט בת ים'),
      el('span', { className: 'landing-tag' }, 'השבטים 12 · בניין 3')
    ]),
    el('h1', { style: 'font-size:26px;margin:0' }, greetingWord() + ', ' + S.me.name),
    el('p', { style: 'margin:0;color:#e2e8f0;font-size:14px' },
      'חדר הדיירים המשותף · דירה ' + S.me.apt + ' — כאן אפשר לבדוק זמינות, לשריין תאריך ולפתוח את הדלת החכמה לאחר אישור הוועד.'
    ),
    el('div', { className: 'row', style: 'margin-top:4px' }, [
      ib('cal', 'לסגירת חדר דיירים', function () { go('cal'); }, 'btn'),
      btn('השריונים שלי', function () { go('mine'); }, 'btn soft')
    ])
  ]);

  // כרטיס פתיחת דלת חכמה בדף הנחיתה (פתוח רק אם ניתן אישור מנהל)
  var openNow = open_.filter(function (b) { return b.canOpen; })[0];
  var nextApproved = open_.filter(function (b) { return b.status === 'approved' || b.status === 'inuse'; })[0];

  var doorCard = div('door-panel' + (openNow ? ' unlocked' : ''), [
    div('door-status-row', [
      div('grow', [
        el('h3', {}, openNow ? 'גישה לדלת החדר פתוחה עכשיו' : 'דלת חדר הדיירים נעולה'),
        div('muted', openNow
          ? 'זמן השריון שלך פעיל כרגע (' + (S.slots[openNow.slot] || SLOT[openNow.slot]) + ').'
          : nextApproved
            ? 'השריון שלך ל-' + longDate(nextApproved.date) + ' אושר. הדלת תיפתח כאן רק בזמן שנקבע (' + (nextApproved.slot === 'morning' ? '09:45–15:00' : '17:45–23:00') + ').'
            : 'פתיחת הדלת תתאפשר כאן אך ורק לאחר אישור השריון על ידי מנהל הוועד.')
      ]),
      pill(openNow ? 'פתוח עכשיו' : nextApproved ? 'אושר · טרם הזמן' : 'ממתין לאישור', openNow ? 'ok' : 'wait')
    ]),
    openNow
      ? ib('key', 'פתיחת דלת חדר הדיירים', function () {
          call('openDoor', { id: openNow.id }, function (r) { say(r.message); });
        }, 'btn btn-door-live')
      : el('button', { type: 'button', className: 'btn btn-door-locked', disabled: true },
          nextApproved ? '🔒 הדלת תיפתח בזמן השריון שנקבע' : '🔒 פתיחת דלת (דורש אישור מנהל)')
  ]);

  return [
    div('body', [
      greeting,
      doorCard,
      open_.length
        ? div('', open_.map(residentBookingCard))
        : div('card empty', [
            el('h3', {}, 'אין לך שריונים קרובים'),
            div('muted', 'לחץ על "לסגירת חדר דיירים" כדי לבחור תאריך פנוי.')
          ])
    ])
  ];
}

function residentBookingsView() {
  var list = residentMine();
  return [
    hero('השריונים שלי', list.length + ' בקשות / שריונים'),
    div('body', list.length
      ? list.map(residentBookingCard)
      : div('card empty', [el('h3', {}, 'עדיין לא שריינת תאריך'), ib('plus', 'ללוח הזמינות', function () { go('cal'); })]))
  ];
}

function residentCalendarView() {
  return [hero('לוח זמינות', 'בחירת תאריך לשריון'), div('body', calendar())];
}

function residentRulesView() {
  return [
    hero('נהלי חדר הדיירים', 'שני שלבי האישור וכללי השימוש'),
    div('body', [twoStepNotice()].concat(rulesCards()))
  ];
}

function residentBookingCard(b) {
  return div('card', [
    div('row', [
      div('date', [el('b', {}, String(Number(b.date.slice(8)))), el('span', {}, MONTHS[Number(b.date.slice(5, 7)) - 1])]),
      div('grow', [
        el('h3', {}, longDate(b.date)),
        div('muted', SLOT[b.slot] + (b.purpose ? ' · ' + b.purpose : '') + ' · צ׳ק: ' + CHECK[b.checkStatus])
      ]),
      statusPill(b)
    ]),
    btn('פרטים ופעולות', function () { residentDetails(b); }, 'btn soft small')
  ]);
}

function makeSigPad() {
  var c = el('canvas', { width: 400, height: 140 });
  var x = c.getContext('2d'), down = false, signed = false;
  x.lineWidth = 2.5; x.lineCap = 'round'; x.strokeStyle = '#0f172a';
  function pos(e) {
    var r = c.getBoundingClientRect();
    return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height];
  }
  c.onpointerdown = function (e) { down = true; c.setPointerCapture(e.pointerId); x.beginPath(); x.moveTo.apply(x, pos(e)); };
  c.onpointermove = function (e) { if (down) { x.lineTo.apply(x, pos(e)); x.stroke(); signed = true; } };
  c.onpointerup = c.onpointercancel = function () { down = false; };
  return {
    node: c,
    isSigned: function () { return signed; },
    value: function () { return signed ? c.toDataURL('image/png') : ''; },
    clear: function () { x.clearRect(0, 0, c.width, c.height); signed = false; }
  };
}

function daySheet(iso) {
  var chosen = null;
  var selectedPurpose = '';
  var otherInput = field('פרט/י למה מיועד השימוש בחדר');
  otherInput.node.style.display = 'none';

  var purposes = ['יום הולדת', 'מפגש משפחתי', 'חוג / סדנה', 'ישיבת דיירים', 'אחר'];
  var purposeChips = div('chips', purposes.map(function (label) {
    var chip = btn(label, function () {
      selectedPurpose = label;
      [].forEach.call(purposeChips.children, function (c) { c.classList.toggle('on', c === chip); });
      otherInput.node.style.display = label === 'אחר' ? 'flex' : 'none';
      if (label !== 'אחר') otherInput.input.value = '';
      sync();
    }, '');
    return chip;
  }));

  otherInput.input.oninput = sync;

  var sigPad = makeSigPad();
  var ok = tick('קראתי והבנתי את נהלי חדר הדיירים, ואמסור צ׳ק פיקדון לוועד', false, sync);

  var send = btn('בחרו משבצת זמן', function () {
    var finalPurpose = selectedPurpose === 'אחר' ? otherInput.input.value.trim() : selectedPurpose;
    if (!finalPurpose) return say('יש לציין את מטרת השימוש בחדר');
    if (!sigPad.value()) return say('יש לחתום בתיבת החתימה על אישור הנהלים');
    act('book', {
      date: iso,
      slot: chosen,
      purpose: finalPurpose,
      consent: ok.on,
      residentSig: sigPad.value()
    }, 'הבקשה והחתימה שלך נשלחו לאישור מנהל הוועד.');
  });

  function sync() {
    var hasPurpose = selectedPurpose && (selectedPurpose !== 'אחר' || otherInput.input.value.trim().length > 0);
    send.disabled = !chosen || !hasPurpose || !ok.on;
    send.textContent = !chosen
      ? 'בחרו בוקר או ערב'
      : !hasPurpose
        ? 'בחרו מטרת שימוש'
        : !ok.on
          ? 'יש לאשר את הנהלים'
          : 'שליחת בקשה חתומה ל' + SLOT[chosen];
  }

  var opts = ['morning', 'evening'].map(function (s) {
    var st = openSlot(iso, s);
    var o = btn([
      el('div', {}, [el('h3', {}, SLOT[s]), div('muted', S.slots[s])]),
      pill(st === 'free' ? 'פנוי' : st === 'tentative' ? 'ממתין' : 'תפוס', st === 'free' ? 'ok' : st === 'tentative' ? 'wait' : 'bad')
    ], function () {
      chosen = s;
      opts.forEach(function (x) { x.classList.toggle('on', x === o); });
      sync();
    }, 'opt');
    o.disabled = st === 'taken';
    return o;
  });

  sync();
  sheet(longDate(iso), [
    div('muted', 'שלב 2: בקשה זו תועבר לחתימה ואישור מנהל הוועד לשימוש בחדר הדיירים.')
  ].concat(opts, [
    el('h3', { style: 'margin-top:6px' }, 'מטרת השימוש בחדר'),
    purposeChips,
    otherInput.node,
    ok,
    el('h3', { style: 'margin-top:4px' }, 'חתימת הדייר על הבנת הנהלים'),
    sigPad.node,
    btn('ניקוי חתימה', sigPad.clear, 'btn soft small'),
    send
  ]));
}

function residentDetails(b) {
  var kids = [
    div('row', [div('grow', el('h3', {}, longDate(b.date) + ' · ' + SLOT[b.slot])), statusPill(b)]),
    div('muted', 'מטרת השימוש: ' + (b.purpose || 'לא צוינה') + '\nסטטוס צ׳ק פיקדון: ' + CHECK[b.checkStatus] + (b.checkNo ? ' (' + b.checkNo + ')' : ''))
  ];

  if (b.residentSig || b.managerSig) {
    kids.push(div('explain-box', [
      el('strong', {}, 'חתימות הצדדים על הנהלים'),
      div('row', [
        div('grow', [
          div('muted', 'חתימת הדייר'),
          b.residentSig ? el('img', { src: b.residentSig, style: 'width:100%;height:60px;object-fit:contain;background:#fff;border:1px solid #cbd5e1;border-radius:8px' }) : div('muted', 'טרם נחתם')
        ]),
        div('grow', [
          div('muted', 'חתימת מנהל הוועד'),
          b.managerSig ? el('img', { src: b.managerSig, style: 'width:100%;height:60px;object-fit:contain;background:#fff;border:1px solid #cbd5e1;border-radius:8px' }) : div('muted', 'ממתין לאישור וחתימה')
        ])
      ])
    ]));
  }

  if (b.canOpen) {
    kids.push(ib('key', 'פתיחת דלת החדר', function () {
      call('openDoor', { id: b.id }, function (r) { say(r.message); });
    }, 'btn door'));
  }
  if ((b.status === 'requested' || b.status === 'approved') && b.date >= S.today) {
    kids.push(btn('ביטול שריון', function () { act('cancel', { id: b.id }, 'השריון בוטל.'); }, 'btn danger'));
  }
  sheet('פרטי השריון שלי', kids);
}
function residentTabs() {
  return [
    ['home', 'בית', 'home'],
    ['cal', 'לוח', 'cal'],
    ['mine', 'שלי', 'list'],
    ['rules', 'נהלים', 'book']
  ];
}