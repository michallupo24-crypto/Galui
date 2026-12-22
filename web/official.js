// Published salary figures per role, shown next to (never mixed into) users' reports.
// Taken from the workbook "נתוני שכר לפי מקצוע בישראל" (22.12.2026).
// cbs: employees aged 25+, part-time included; CBS table 2.3 as quoted by NETO.
// mof: public sector only, per full-time position; Ministry of Finance.
// Roles without a matching occupation are left out on purpose.
export const officialSource = (o) => (o.src === 'cbs' ? 'הלמ"ס, כפי שצוטט באתר NETO' : 'משרד האוצר');
export const officialScope = (o) => (o.src === 'cbs' ? 'שכירים בני 25 ומעלה בכל המשק, כולל משרות חלקיות' : `${o.body}, בחישוב למשרה מלאה`);

export const OFFICIAL = {
  be: { src: 'cbs', title: "מתכנתים", year: 2023, med: 31511, url: "https://www.neto.work/%D7%AA%D7%A2%D7%A8%D7%99%D7%A3-%D7%9E%D7%AA%D7%9B%D7%A0%D7%AA-%D7%A2%D7%A6%D7%9E%D7%90%D7%99/" },
  fe: { src: 'cbs', title: "מתכנתים", year: 2023, med: 31511, url: "https://www.neto.work/%D7%AA%D7%A2%D7%A8%D7%99%D7%A3-%D7%9E%D7%AA%D7%9B%D7%A0%D7%AA-%D7%A2%D7%A6%D7%9E%D7%90%D7%99/" },
  mk: { src: 'cbs', title: "מנהלי מכירות ושיווק", year: 2023, med: 28132, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%9E%D7%A0%D7%94%D7%9C-%D7%AA-%D7%9E%D7%9B%D7%99%D7%A8%D7%95%D7%AA-%D7%91%D7%99%D7%A0%D7%9C%D7%90%D7%95%D7%9E%D7%99-240253/" },
  rm: { src: 'cbs', title: "מנהלים בתחום המסחר הקמעוני והסיטוני", year: 2023, med: 18176, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%9E%D7%A0%D7%94%D7%9C-%D7%AA-%D7%A1%D7%A0%D7%99%D7%A3-240247/" },
  hr: { src: 'cbs', title: "בעלי משלח יד בתחומי כוח אדם וקריירה", year: 2023, med: 17741, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%9E%D7%A0%D7%94%D7%9C-%D7%AA-%D7%92%D7%99%D7%95%D7%A1-237103/" },
  ac: { src: 'cbs', title: "רואי חשבון", year: 2023, med: 18737, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%A8%D7%95%D7%97-%D7%A8%D7%90%D7%99%D7%99%D7%AA-%D7%97%D7%A9%D7%91%D7%95%D7%9F-238587/" },
  bk: { src: 'cbs', title: "מנהלי חשבונות ובעלי משלח יד דומה", year: 2023, med: 10812, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%94%D7%A0%D7%94%D7%9C%D7%AA-%D7%97%D7%A9%D7%91%D7%95%D7%A0%D7%95%D7%AA-%D7%A1%D7%95%D7%92-2-3-240456/" },
  py: { src: 'cbs', title: "פקידי שכר", year: 2023, med: 13986, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%97%D7%A9%D7%91-%D7%A9%D7%9B%D7%A8-236632/" },
  lw: { src: 'cbs', title: "עורכי דין", year: 2023, med: 19563, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%A2%D7%95%D7%A8%D7%9A-%D7%AA-%D7%93%D7%99%D7%9F-237349/" },
  by: { src: 'cbs', title: "קניינים", year: 2023, med: 15105, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%A7%D7%A0%D7%99%D7%99%D7%9F-%D7%99%D7%AA-240315/" },
  me: { src: 'cbs', title: "מהנדסי מכונות", year: 2023, med: 23961, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%9E%D7%94%D7%A0%D7%93%D7%A1-%D7%AA-%D7%9E%D7%9B%D7%95%D7%A0%D7%95%D7%AA-237451/" },
  ce: { src: 'cbs', title: "מהנדסים אזרחיים", year: 2023, med: 21303, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%9E%D7%94%D7%A0%D7%93%D7%A1-%D7%AA-%D7%A7%D7%95%D7%A0%D7%A1%D7%98%D7%A8%D7%95%D7%A7%D7%A6%D7%99%D7%94-237557/" },
  mt: { src: 'cbs', title: "הנדסאי מכונות וטכנאי הנדסת מכונות", year: 2023, med: 18051, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%98%D7%9B%D7%A0%D7%90%D7%99-%D7%AA-%D7%94%D7%A0%D7%93%D7%A1%D7%90%D7%99-%D7%AA-%D7%9E%D7%9B%D7%95%D7%A0%D7%95%D7%AA-237154/" },
  ct: { src: 'cbs', title: "הנדסאי וטכנאי הנדסה אזרחית", year: 2023, med: 15091, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%94%D7%A0%D7%93%D7%A1%D7%90%D7%99-%D7%AA-%D7%90%D7%93%D7%A8%D7%99%D7%9B%D7%9C%D7%95%D7%AA-240148/" },
  in: { src: 'cbs', title: "מעצבי פנים ומעצבים דומים", year: 2023, med: 9336, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%9E%D7%A2%D7%A6%D7%91-%D7%AA-%D7%A4%D7%A0%D7%99%D7%9D-%D7%A9%D7%A8%D7%98%D7%95%D7%98-%D7%95%D7%AA%D7%95%D7%9B%D7%A0%D7%99%D7%95%D7%AA-%D7%A2%D7%91%D7%95%D7%93%D7%94-235444/" },
  ms: { src: 'mof', title: "רופאים מומחים", body: "כלל המגזר הציבורי", year: 2025, avg: 49583, url: "https://www.davar1.co.il/707994/" },
  re: { src: 'mof', title: "רופאים מתמחים ותחומיים", body: "כלל המגזר הציבורי", year: 2025, avg: 23967, url: "https://www.davar1.co.il/707994/" },
  gp: { src: 'cbs', title: "רופאים כלליים", year: 2023, med: 34044, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%A8%D7%95%D7%A4%D7%90-%D7%94-240639/" },
  ns: { src: 'mof', title: "אחים ואחיות", body: "כלל המגזר הציבורי", year: 2025, avg: 23439, url: "https://www.davar1.co.il/707994/" },
  ph: { src: 'mof', title: "רוקחים", body: "בתי חולים ציבוריים", year: 2024, avg: 20653, url: "https://www.c14.co.il/article/1689367" },
  xr: { src: 'mof', title: "רנטגנאים", body: "בתי חולים ציבוריים", year: 2024, avg: 21194, url: "https://www.c14.co.il/article/1689367" },
  pt: { src: 'mof', title: "פיזיותרפיסטים", body: "גופים ציבוריים", year: 2022, med: 19376, avg: 21636, url: "https://www.gov.il/BlobFolder/reports/salary-superior-report-public-body-2021-2022-main/he/salary-supervisor-reports_salary-superior-report-public-body-2021-2022-full-version.pdf" },
  ot: { src: 'mof', title: "מרפאים בעיסוק", body: "גופים ציבוריים", year: 2022, med: 14071, avg: 16507, url: "https://www.gov.il/BlobFolder/reports/salary-superior-report-public-body-2021-2022-main/he/salary-supervisor-reports_salary-superior-report-public-body-2021-2022-full-version.pdf" },
  sl: { src: 'mof', title: "קלינאי תקשורת", body: "גופים ציבוריים", year: 2022, med: 13770, avg: 16094, url: "https://www.gov.il/BlobFolder/reports/salary-superior-report-public-body-2021-2022-main/he/salary-supervisor-reports_salary-superior-report-public-body-2021-2022-full-version.pdf" },
  vt: { src: 'mof', title: "רופאים וטרינריים", body: "גופים ציבוריים", year: 2022, med: 32462, avg: 34154, url: "https://www.gov.il/BlobFolder/reports/salary-superior-report-public-body-2021-2022-main/he/salary-supervisor-reports_salary-superior-report-public-body-2021-2022-full-version.pdf" },
  tc: { src: 'mof', title: "מורים וגננות", body: "מערכת החינוך הממשלתית", year: 2024, avg: 16242, url: "https://www.gov.il/BlobFolder/reports/salary-supervisor-report-education-system-2023-2024-main/he/salary-supervisor-reports_salary-supervisor-report-education-system-2023-2024-full-version.pdf" },
  sp: { src: 'mof', title: "מנהלי בתי ספר", body: "מערכת החינוך הממשלתית", year: 2024, avg: 30217, url: "https://www.gov.il/BlobFolder/reports/salary-supervisor-report-education-system-2023-2024-main/he/salary-supervisor-reports_salary-supervisor-report-education-system-2023-2024-full-version.pdf" },
  ta: { src: 'cbs', title: "סייעים למורים", year: 2023, med: 7076, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%A1%D7%99%D7%99%D7%A2-%D7%AA-%D7%9E%D7%98%D7%A4%D7%9C-%D7%AA-237305/" },
  sw: { src: 'cbs', title: "עובדים סוציאליים ויועצים בתחומי חברה ורווחה", year: 2023, med: 11850, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%A2%D7%95%D7%91%D7%93-%D7%AA-%D7%A1%D7%95%D7%A6%D7%99%D7%90%D7%9C%D7%99-237350/" },
  ps: { src: 'mof', title: "פסיכולוגים", body: "כלל המגזר הציבורי", year: 2025, avg: 21208, url: "https://www.davar1.co.il/707994/" },
  cs: { src: 'cbs', title: "פקידים במרכזי מידע ללקוחות", year: 2023, med: 7478, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%90%D7%97%D7%A8%D7%90%D7%99-%D7%AA-%D7%9E%D7%A9%D7%9E%D7%A8%D7%AA-%D7%A9%D7%99%D7%A8%D7%95%D7%AA-%D7%9C%D7%A7%D7%95%D7%97%D7%95%D7%AA-237511/" },
  oc: { src: 'cbs', title: "פקידי משרד כלליים", year: 2023, med: 8676, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%90%D7%93%D7%9E%D7%99%D7%A0%D7%99%D7%A1%D7%98%D7%A8%D7%A6%D7%99%D7%94-%D7%91%D7%A7-%D7%90%D7%95%D7%A4%D7%99%D7%A1-237356/" },
  se: { src: 'cbs', title: "עובדי מזכירות (כללי)", year: 2023, med: 8475, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%9E%D7%96%D7%9B%D7%99%D7%A8%D7%95%D7%AA-%D7%A4%D7%A7%D7%99%D7%93%D7%95%D7%AA-240544/" },
  sa: { src: 'cbs', title: "סוכני מכירות בתחום המסחר הכללי", year: 2023, med: 16541, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%9E%D7%A0%D7%94%D7%9C-%D7%AA-%D7%AA%D7%99%D7%A7-%D7%9C%D7%A7%D7%95%D7%97-237358/" },
  ss: { src: 'cbs', title: "עוזרי מכירה בחנויות", year: 2023, med: 6791, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%9E%D7%9B%D7%99%D7%A8%D7%95%D7%AA-%D7%A4%D7%A8%D7%95%D7%A0%D7%98%D7%9C%D7%99%D7%95%D7%AA-238548/" },
  sh: { src: 'cbs', title: "סדרני סחורות וממלאי מדפים", year: 2023, med: 7168, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%9E%D7%9C%D7%A7%D7%98-%D7%AA-240489/" },
  ck: { src: 'cbs', title: "טבחים", year: 2023, med: 8403, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%98%D7%91%D7%97-%D7%99%D7%AA-%D7%9C%D7%A0%D7%99%D7%94%D7%95%D7%9C-%D7%91%D7%99%D7%AA-%D7%A7%D7%A4%D7%94-%D7%97%D7%9C%D7%91%D7%99-%D7%99%D7%91%D7%A0%D7%94-239664/" },
  kh: { src: 'cbs', title: "עוזרי מטבח", year: 2023, med: 6549, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%A2%D7%95%D7%91%D7%93-%D7%AA-%D7%9E%D7%98%D7%91%D7%97-237539/" },
  cl: { src: 'cbs', title: "עובדי ניקיון", year: 2023, med: 6396, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%A2%D7%95%D7%91%D7%93-%D7%AA-%D7%A0%D7%99%D7%A7%D7%99%D7%95%D7%9F-237172/" },
  fo: { src: 'cbs', title: "מנהלי עבודה בבניין", year: 2023, med: 19605, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%9E%D7%A0%D7%94%D7%9C-%D7%AA-%D7%A2%D7%91%D7%95%D7%93%D7%94-%D7%91%D7%91%D7%A0%D7%99%D7%9F-237489/" },
  el: { src: 'cbs', title: "חשמלאי בניין וחשמלאים אחרים (ראשיים ומוסמכים)", year: 2023, med: 13281, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%97%D7%A9%D7%9E%D7%9C%D7%90%D7%99-%D7%AA-%D7%9E%D7%95%D7%A1%D7%9E%D7%9A-%D7%AA-238971/" },
  ep: { src: 'cbs', title: "חשמלאים מעשיים וחשמלאים מסויגים", year: 2023, med: 6969, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%A2%D7%95%D7%96%D7%A8-%D7%AA-%D7%97%D7%A9%D7%9E%D7%9C%D7%90%D7%99-%D7%AA-240461/" },
  et: { src: 'cbs', title: "מתקינים ואנשי שירות בתחום האלקטרוניקה", year: 2023, med: 13944, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%98%D7%9B%D7%A0%D7%90%D7%99-%D7%AA-%D7%9E%D7%AA%D7%97-%D7%A0%D7%9E%D7%95%D7%9A-239020/" },
  im: { src: 'cbs', title: "מכונאים ומתקנים של מכונות חקלאיות ותעשייתיות", year: 2023, med: 15606, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%90%D7%99%D7%A9-%D7%90%D7%A9%D7%AA-%D7%90%D7%97%D7%96%D7%A7%D7%94-240122/" },
  am: { src: 'cbs', title: "מכונאים ומתקנים של כלי רכב מנועיים", year: 2023, med: 11730, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%9E%D7%A0%D7%94%D7%9C-%D7%AA-%D7%9E%D7%95%D7%A1%D7%9A-239399/" },
  wl: { src: 'cbs', title: "מסגרים", year: 2023, med: 10498, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%9E%D7%A1%D7%92%D7%A8-%D7%99%D7%AA-237558/" },
  si: { src: 'cbs', title: "מפקחי תעשייה", year: 2023, med: 15587, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%90%D7%91%D7%98%D7%97%D7%AA-%D7%90%D7%99%D7%9B%D7%95%D7%AA-%D7%95%D7%A4%D7%99%D7%A7%D7%95%D7%97-240694/" },
  ea: { src: 'cbs', title: "מרכיבי ציוד חשמלי ואלקטרוני", year: 2023, med: 9858, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%97%D7%95%D7%95%D7%98-%D7%AA-240226/" },
  pk: { src: 'cbs', title: "מפעילי מכונות לאריזה, למילוי בבקבוקים ולתיוג מוצרים", year: 2023, med: 8695, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%9E%D7%A4%D7%A2%D7%99%D7%9C-%D7%94-%D7%9E%D7%9B%D7%95%D7%A0%D7%95%D7%AA-240584/" },
  fw: { src: 'cbs', title: "פועלים בלתי מקצועיים בתעשייה לנמ\"א", year: 2023, med: 7679, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%A2%D7%95%D7%91%D7%93-%D7%AA-%D7%99%D7%99%D7%A6%D7%95%D7%A8-%D7%9B%D7%9C%D7%9C%D7%99-240110/" },
  ik: { src: 'cbs', title: "פקידי מלאי", year: 2023, med: 11704, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%9E%D7%97%D7%A1%D7%A0%D7%90%D7%99-%D7%AA-237545/" },
  fl: { src: 'cbs', title: "מפעילי משאיות הרמה (מלגזנים)", year: 2023, med: 11714, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%9E%D7%9C%D7%92%D7%96%D7%9F-%D7%99%D7%AA-238972/" },
  td: { src: 'cbs', title: "נהגי משאיות ומשאיות כבדות", year: 2023, med: 12087, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%A0%D7%94%D7%92-%D7%AA-%D7%92-%D7%A2%D7%93-12-%D7%98%D7%95%D7%9F-240184/" },
  bd: { src: 'cbs', title: "נהגי אוטובוסים וחשמליות", year: 2023, med: 14046, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%A0%D7%94%D7%92-%D7%AA-%D7%90%D7%95%D7%98%D7%95%D7%91%D7%95%D7%A1-239359/" },
  gr: { src: 'cbs', title: "גננים ומגדלים של גידולי גן ושל צמחי משתלות", year: 2023, med: 7653, url: "https://www.neto.work/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%92%D7%A0%D7%9F-237418/" },
};

// Women against men, average gross per hour, 2022, by main occupation group (not by single role).
const GENDER_GAP = {
  mgr: { l: 'מנהלים', f: 126.2, m: 161.5 },
  aca: { l: 'משלח יד אקדמי', f: 96.6, m: 139.4 },
  tec: { l: 'הנדסאים, טכנאים וסוכנים', f: 69.2, m: 90.9 },
  sal: { l: 'מכירות ושירותים', f: 43.9, m: 56.4 },
};
export const GENDER_GAP_URL = 'https://www.cbs.gov.il/he/mediarelease/DocLib/2025/212/26_25_212b.pdf';
const GROUPS = {
  mgr: ['mk', 'rm', 'sp'],
  aca: ['be', 'fe', 'hr', 'ac', 'lw', 'me', 'ce', 'ms', 're', 'gp', 'ns', 'ph', 'pt', 'ot', 'sl', 'vt', 'tc', 'sw', 'ps'],
  tec: ['bk', 'by', 'mt', 'ct', 'in', 'xr', 'sa', 'fo', 'si'],
  sal: ['ta', 'ss', 'ck'],
};
export function officialGap(role) {
  const g = Object.keys(GROUPS).find((k) => GROUPS[k].includes(role));
  return g ? { group: GENDER_GAP[g].l, pct: Math.round((1 - GENDER_GAP[g].f / GENDER_GAP[g].m) * 100) } : null;
}
