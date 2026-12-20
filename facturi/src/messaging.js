import { formatMoney } from './util.js';

// ---------------------------------------------------------------------------
// Message templates. Every customer-facing message exists in French and in
// Moroccan-Arabic (Darija-flavored). Reminders escalate by "stage": the first
// is friendly, the last is firm. Pure functions -> easy to preview/test.
// ---------------------------------------------------------------------------

const DOC_LABEL = {
  fr: { devis: 'devis', facture: 'facture', avoir: 'avoir' },
  ar: { devis: 'عرض سعر', facture: 'فاتورة', avoir: 'إشعار دائن' }
};

const T = {
  fr: {
    pay: 'Payer en ligne',
    thanks: 'Merci d’avance.',
    sign: 'Cordialement,',
    stages: [
      {
        subject: 'Petit rappel : {{number}} ({{amount}})',
        body:
          'Bonjour {{client}},\n\n' +
          'J’espère que vous allez bien. Un petit rappel tout simple : notre {{label}} {{number}} ' +
          'd’un montant de {{amount}} TTC reste à régler{{overdue}}.\n\n' +
          'Si le paiement a déjà été effectué, merci de ne pas tenir compte de ce message.'
      },
      {
        subject: 'Rappel : {{number}} en attente ({{amount}})',
        body:
          'Bonjour {{client}},\n\n' +
          'Sauf erreur de notre part, la {{label}} {{number}} ({{amount}} TTC) demeure impayée{{overdue}}.\n\n' +
          'Pouvez-vous procéder au règlement ou nous indiquer une date ? Merci beaucoup.'
      },
      {
        subject: 'Dernier rappel avant régularisation : {{number}}',
        body:
          'Bonjour {{client}},\n\n' +
          'Malgré nos précédents rappels, la {{label}} {{number}} d’un montant de {{amount}} reste ouverte{{overdue}}.\n\n' +
          'Sans retour de votre part rapidement, nous serons contraints de suspendre les prestations. ' +
          'Merci de régulariser votre situation.'
      }
    ]
  },
  ar: {
    pay: 'الأداء عبر الإنترنت',
    thanks: 'شكرا مقدما.',
    sign: 'مع تحياتنا،',
    stages: [
      {
        subject: 'تذكير بسيط: {{number}} ({{amount}})',
        body:
          'السلام عليكم {{client}}،\n\n' +
          'نتمنى أن تكون بخير. تذكير بسيط: {{label}} رقم {{number}} بقيمة {{amount}} مع الضريبة ' +
          'لا يزال في انتظار الأداء{{overdue}}.\n\n' +
          'إذا كنتم قد أدّيتم المبلغ، فمن فضلكم تجاهلوا هذه الرسالة.'
      },
      {
        subject: 'تذكير: {{number}} قيد الانتظار ({{amount}})',
        body:
          'السلام عليكم {{client}}،\n\n' +
          'يبدو أن {{label}} رقم {{number}} ({{amount}} مع الضريبة) لم يتم أداؤه بعد{{overdue}}.\n\n' +
          'هل يمكنكم تسوية المبلغ أو إخبارنا بتاريخ الدفع؟ شكرا لكم.'
      },
      {
        subject: 'تذكير أخير قبل التسوية: {{number}}',
        body:
          'السلام عليكم {{client}}،\n\n' +
          'رغم تذكيراتنا السابقة، لا تزال {{label}} رقم {{number}} بقيمة {{amount}} غير مؤداة{{overdue}}.\n\n' +
          'بدون رد منكم في أقرب وقت، سنضطر إلى إيقاف الخدمات. من فضلكم تسوية وضعكم.'
      }
    ]
  }
};

function fill(template, vars) {
  return String(template || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) =>
    k in vars ? String(vars[k]) : ''
  );
}

export function buildReminder({ doc, client, settings, overdueDays, stage = 0, lang = 'fr' }) {
  const L = lang === 'ar' ? T.ar : T.fr;
  const labels = DOC_LABEL[lang === 'ar' ? 'ar' : 'fr'];
  const idx = Math.min(Math.max(stage, 0), L.stages.length - 1);
  const tpl = L.stages[idx];
  const business = settings.company_name || (lang === 'ar' ? 'فريقنا' : 'notre équipe');
  const amount = formatMoney(doc.total_ttc_cents, settings.currency || 'MAD');
  const overdue =
    overdueDays > 0
      ? lang === 'ar'
        ? ` (متأخر بـ ${overdueDays} يوم)`
        : ` (en retard de ${overdueDays} jour${overdueDays === 1 ? '' : 's'})`
      : '';
  const pay = settings.payment_link ? `\n${L.pay} : ${settings.payment_link}\n` : '';
  const vars = {
    client: client.nom || (lang === 'ar' ? 'العميل' : 'client'),
    number: doc.number || '',
    amount,
    label: labels[doc.type] || 'document',
    overdue
  };
  const subject = fill(tpl.subject, vars);
  const body = fill(tpl.body, vars) + pay + `\n\n${L.sign}\n${business}`;
  return { subject, body };
}

// Short summary used by the "Partager sur WhatsApp" button (devis / facture).
export function buildDocumentMessage({ doc, settings, lang = 'fr', url = '' }) {
  const labels = DOC_LABEL[lang === 'ar' ? 'ar' : 'fr'];
  const amount = formatMoney(doc.total_ttc_cents, settings.currency || 'MAD');
  const business = settings.company_name || 'Facturi';
  if (lang === 'ar') {
    return (
      `${business}\n` +
      `${labels[doc.type] || 'مستند'} رقم ${doc.number || ''}\n` +
      `المجموع: ${amount}\n` +
      (url ? `للاطلاع: ${url}` : '')
    );
  }
  return (
    `${business}\n` +
    `${labels[doc.type] || 'Document'} n° ${doc.number || ''}\n` +
    `Montant total : ${amount}\n` +
    (url ? `À consulter : ${url}` : '')
  );
}
