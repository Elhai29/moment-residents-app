/* =========================================
   js/api.js — סנכרון מקומי + הרשמה/התחברות + מחולל הודעות מייל וווצאפ
   ========================================= */

var DB_KEY = 'moment-room-db-v2';
var MGR_EMAIL = 'manager@demo.co.il';

function uid() { return Math.random().toString(36).slice(2, 10); }
function today_() { return new Date().toISOString().slice(0, 10); }
function addDays_(d, n) { return new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10); }
function cleanPhone972(p) {
  return '972' + String(p || '').replace(/\D/g, '').replace(/^0/, '');
}
function inWindow_(b) {
  if (!b || (b.status !== 'approved' && b.status !== 'inuse')) return false;
  if (b.date !== today_()) return false;
  var now = new Date();
  var hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  var w = b.slot === 'morning' ? ['09:45', '15:00'] : ['17:45', '23:00'];
  return hhmm >= w[0] && hhmm <= w[1];
}

function defaultDB() {
  var m = { id: 'mgr-1', email: MGR_EMAIL, name: 'יעל (מנהלת ועד)', apt: '1', phone: '050-0000000', status: 'approved' };
  var d = { id: 'res-1', email: 'dayar@demo.co.il', name: 'נועה לוי', apt: '42', phone: '050-1234567', status: 'approved' };
  var o = { id: 'res-2', email: 'other@demo.co.il', name: 'דני כהן', apt: '117', phone: '052-7654321', status: 'approved' };
  var n = { id: 'res-3', email: 'new@demo.co.il', name: 'מיכל אברהם', apt: '9', phone: '054-9876543', status: 'pending' };
  return {
    Residents: [m, d, o, n],
    Bookings: [
      { id: uid(), residentId: d.id, apt: d.apt, name: d.name, phone: d.phone, date: today_(), slot: 'evening', purpose: 'הדגמת דלת חכמה', status: 'approved', checkStatus: 'received', checkNo: '1042' },
      { id: uid(), residentId: o.id, apt: o.apt, name: o.name, phone: o.phone, date: addDays_(today_(), 3), slot: 'evening', purpose: 'מפגש משפחתי', status: 'approved', checkStatus: 'received', checkNo: '2201' },
      { id: uid(), residentId: d.id, apt: d.apt, name: d.name, phone: d.phone, date: addDays_(today_(), 9), slot: 'morning', purpose: 'יום הולדת', status: 'requested', checkStatus: 'pending', checkNo: '' }
    ],
    Sessions: [],
    Notices: [
      { id: uid(), email: d.email, text: 'השריון אושר ליום ' + today_() + '. יש להעביר צ׳ק פיקדון.', when: 'היום 09:00' }
    ]
  };
}

function loadDB() {
  try {
    var raw = localStorage.getItem(DB_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.Bookings) && Array.isArray(parsed.Sessions) && Array.isArray(parsed.Residents)) {
        return parsed;
      }
    }
  } catch (e) {}
  var fresh = defaultDB();
  saveDB(fresh);
  return fresh;
}

function saveDB(db) {
  try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch (e) {}
}

var DB = loadDB();

// סנכרון חי בין טאב הדיירים (index.html) לטאב הניהול (admin.html)
window.addEventListener('storage', function (e) {
  if (e.key === DB_KEY && typeof load === 'function' && typeof token !== 'undefined' && token) {
    DB = loadDB();
    load();
  }
});

// בניית חבילת שליחה למייל ולווצאפ עבור כל אישור
function buildApprovalDispatch(resident, subject, bodyText) {
  return {
    name: resident.name,
    email: resident.email,
    phone: resident.phone,
    subject: 'מומנט בת ים בניין 3 · ' + subject,
    body: bodyText,
    waUrl: 'https://wa.me/' + cleanPhone972(resident.phone) + '?text=' + encodeURIComponent('מומנט בת ים · בניין 3 (השבטים 12)\n' + subject + '\n\n' + bodyText),
    mailUrl: 'mailto:' + encodeURIComponent(resident.email) + '?subject=' + encodeURIComponent('מומנט בת ים בניין 3 · ' + subject) + '&body=' + encodeURIComponent(bodyText)
  };
}

function api(action, tok, p) {
  p = p || {};
  DB = loadDB();

  // הרשמה לדייר חדש (ציבורי)
  if (action === 'register') {
    var email = String(p.email || '').trim().toLowerCase();
    var name = String(p.name || '').trim();
    var apt = String(p.apt || '').trim();
    var phone = String(p.phone || '').trim();
    if (!email || !name || !apt || !phone) throw new Error('יש למלא שם מלא, מספר דירה, טלפון ואימייל');
    if (p.consent !== true) throw new Error('יש לאשר את שמירת הפרטים והנהלים');
    if (DB.Residents.some(function (r) { return r.email.toLowerCase() === email; })) {
      throw new Error('כתובת המייל הזו כבר רשומה במערכת');
    }
    DB.Residents.push({ id: uid(), email: email, name: name, apt: apt, phone: phone, status: 'pending' });
    saveDB(DB);
    return { ok: true };
  }

  // שליחת קוד חד-פעמי (ציבורי)
  if (action === 'sendCode') {
    var target = String(p.email || '').trim().toLowerCase();
    var exists = DB.Residents.some(function (r) { return r.email.toLowerCase() === target; });
    if (!exists) throw new Error('המייל אינו רשום במערכת. לחץ על "הרשמה" כדי להירשם כדייר חדש.');
    setTimeout(function () {
      if (typeof say === 'function') say('מצב ניסיון: קוד הכניסה נשלח למייל (' + target + ') — הקוד הוא 123456');
    }, 80);
    return { ok: true };
  }

  // התחברות (ציבורי)
  if (action === 'login') {
    var loginEmail = String(p.email || '').trim().toLowerCase();
    var code = String(p.code || '').trim();
    var user = DB.Residents.filter(function (r) { return r.email.toLowerCase() === loginEmail; })[0];
    if (!user) throw new Error('המשתמש לא נמצא במערכת');
    if (code !== '123456') throw new Error('קוד שגוי (במצב ניסיון הקוד הוא 123456)');
    var s = { id: uid(), email: user.email };
    DB.Sessions.push(s);
    saveDB(DB);
    return { token: s.id };
  }

  // אימות סשן
  var sess = DB.Sessions.filter(function (x) { return x.id === tok; })[0];
  if (!sess) throw new Error('AUTH');

  var r = DB.Residents.filter(function (x) { return x.email.toLowerCase() === sess.email.toLowerCase(); })[0] || {};
  var isMgr = sess.email.toLowerCase() === MGR_EMAIL;
  var me = {
    id: r.id,
    email: r.email || sess.email,
    name: r.name || 'מנהלת',
    apt: r.apt || '1',
    status: isMgr ? 'approved' : (r.status || 'pending'),
    manager: isMgr
  };

  if (action === 'state') {
    return {
      me: me, today: today_(), maxDate: addDays_(today_(), 60), slots: SLOTS_FULL,
      notices: DB.Notices.filter(function (x) { return x.email.toLowerCase() === me.email.toLowerCase(); }),
      bookings: DB.Bookings.map(function (b) {
        return Object.assign({}, b, {
          mine: b.residentId === me.id,
           canOpen: !isMgr && b.residentId === me.id && inWindow_(b) === today_() && (b.status === 'approved' || b.status === 'inuse')
        });
      }),
      residents: isMgr ? DB.Residents : []
    };
  }

  if (action === 'logout') {
    DB.Sessions = DB.Sessions.filter(function (x) { return x.id !== tok; });
    saveDB(DB);
    return { ok: true };
  }

  // פעולות דייר (חסומות למי שעדיין לא אושר זיהוי)
  if (action === 'book') {
    if (me.status !== 'approved') throw new Error('לא ניתן לשריין לפני אישור ראשוני לזיהוי הדייר על ידי הוועד.');
    if (!p.purpose || !String(p.purpose).trim()) throw new Error('יש לבחור או לפרט את מטרת השימוש בחדר.');
    if (!p.residentSig) throw new Error('יש לחתום על אישור הנהלים לפני שליחת הבקשה.');
    DB.Bookings.push({
      id: uid(),
      residentId: me.id,
      apt: me.apt,
      name: me.name,
      phone: r.phone || '',
      date: p.date,
      slot: p.slot,
      purpose: String(p.purpose).trim(),
      residentSig: p.residentSig,
      managerSig: '',
      status: 'requested',
      checkStatus: 'pending',
      checkNo: ''
    });
    saveDB(DB);
    return { ok: true };
  }

  if (action === 'cancel') {
    DB.Bookings = DB.Bookings.filter(function (b) { return b.id !== p.id; });
    saveDB(DB);
    return { ok: true };
  }
  if (action === 'openDoor') {
    var targetBook = DB.Bookings.filter(function (b) { return b.id === p.id; })[0];
    if (!targetBook || targetBook.residentId !== me.id || !inWindow_(targetBook)) {
      throw new Error('הדלת נפתחת רק ביום השריון ובזמן המאושר (בוקר 09:45-15:00, ערב 17:45-23:00).');
    }
    return { message: 'הדלת נפתחה בהצלחה! ברוכים הבאים לחדר הדיירים.' };
  }

  // פעולות מנהל בלבד
  var managerOnly = ['approve', 'reject', 'setCheck', 'setResident', 'sign'];
  if (managerOnly.indexOf(action) >= 0) {
    if (!isMgr) throw new Error('אין הרשאה: פעולה זו מותרת למנהל הוועד בלבד.');
    var dispatch = null;

    if (action === 'approve') {
      var bk1 = DB.Bookings.filter(function (b) { return b.id === p.id; })[0];
      if (bk1) {
        if (!p.managerSig) throw new Error('יש לחתום כנציג הוועד כדי לאשר את השימוש בחדר.');
        bk1.status = 'approved';
        bk1.managerSig = p.managerSig;
        var res1 = DB.Residents.filter(function (x) { return x.id === bk1.residentId; })[0];
        if (res1) {
          var bodyMsg = 'שלום ' + res1.name + ' (דירה ' + res1.apt + '),\nהשריון שלך לחדר הדיירים בתאריך ' + bk1.date + ' (' + (SLOTS_FULL[bk1.slot] || bk1.slot) + ') עבור "' + bk1.purpose + '" אושר ונחתם על ידי שני הצדדים!\nכפתור פתיחת הדלת החכמה יהיה פעיל באפליקציה ביום האירוע.\nיש להעביר צ׳ק פיקדון לוועד לפני קבלת החדר.';
          DB.Notices.unshift({ id: uid(), email: res1.email, text: 'השריון ל-' + bk1.date + ' אושר ונחתם!', when: 'עכשיו' });
          dispatch = buildApprovalDispatch(res1, 'אישור שריון לחדר הדיירים (' + bk1.date + ')', bodyMsg);
        }
      }
    }

    if (action === 'setResident') {
      var r1 = DB.Residents.filter(function (x) { return x.id === p.id; })[0];
      if (r1) {
        r1.status = p.status;
        if (p.status === 'approved') {
          var resBody = 'שלום ' + r1.name + ' (דירה ' + r1.apt + '),\nהזיהוי שלך כדייר/ת בפרויקט מומנט בת ים בניין 3 (השבטים 12) אושר בהצלחה!\nכעת תוכל/י להיכנס לאפליקציה האישית שלך ולשריין את חדר הדיירים.';
          DB.Notices.unshift({ id: uid(), email: r1.email, text: 'הזיהוי שלך אושר! אפשר כעת לשריין תאריכים.', when: 'עכשיו' });
          dispatch = buildApprovalDispatch(r1, 'אישור זיהוי דייר באפליקציה', resBody);
        }
      }
    }

    if (action === 'reject') {
      var bk2 = DB.Bookings.filter(function (b) { return b.id === p.id; })[0];
      if (bk2) bk2.status = 'rejected';
    }
    if (action === 'setCheck') {
      var bk3 = DB.Bookings.filter(function (b) { return b.id === p.id; })[0];
      if (bk3) { bk3.checkStatus = p.checkStatus; bk3.checkNo = p.checkNo; }
    }
    if (action === 'sign') {
      var bk4 = DB.Bookings.filter(function (b) { return b.id === p.id; })[0];
      if (bk4) bk4.status = p.type === 'handover' ? 'inuse' : 'returned';
    }

    saveDB(DB);
    return { ok: true, dispatch: dispatch };
  }

  return { ok: true };
}

var google = {
  script: {
    run: (function () {
      function mk(ok, no) {
        return {
          withSuccessHandler: function (f) { return mk(f, no); },
          withFailureHandler: function (f) { return mk(ok, f); },
          api: function (a, t, p) {
            try {
              var res = api(a, t, p);
              if (ok) ok(res);
            } catch (e) {
              console.error('API Error:', a, e);
              if (no) no(e);
            }
          }
        };
      }
      return mk();
    })()
  }
};