// فحص الباركود الحقيقي: سيرفرات MQTT + صفحات الموقع المنشور (توب 10، ألعاب الجوال، حكم سين جيم)
import { chromium, webkit, firefox, devices } from 'playwright';
import mqtt from 'mqtt';
import fs from 'fs';
const SITE = 'https://fareskh-sketch.github.io/diwaniya/';
const W = ms => new Promise(r => setTimeout(r, ms));
const out = [];
const log = (...a) => { const s = a.join(' '); console.log(s); out.push(s); };
{const r=await fetch(SITE+'mqtt.min.js');log('- مكتبة الاتصال من الموقع: '+r.status+' '+((await r.text()).length)+'B')}
const BROKERS = ['wss://public:public@public.cloud.shiftr.io', 'wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt', 'wss://test.mosquitto.org:8081/mqtt', 'wss://broker.emqx.io:8084/mqtt?x=443'];
async function probe(u, size) {
  return new Promise(res => {
    const t0 = Date.now(); let tc = 0; const T = 'dwci/' + Math.random().toString(36).slice(2);
    const c = mqtt.connect(u.replace('?x=443', ''), { reconnectPeriod: 0, connectTimeout: 10000 });
    const done = r => { try { c.end(true) } catch (e) { } res(r) };
    c.on('connect', () => { tc = Date.now() - t0; c.subscribe(T, () => c.publish(T, 'x'.repeat(size))) });
    c.on('message', () => done(`ok connect ${tc}ms, ${size}B roundtrip ${Date.now() - t0}ms`));
    c.on('error', e => done('ERR ' + e.message));
    setTimeout(() => done(tc ? `connected ${tc}ms but ${size}B message never came back` : 'TIMEOUT'), 12000);
  });
}
log('## 1) سيرفرات الاتصال');
for (const u of [...new Set(BROKERS.map(x => x.replace('?x=443', '')))]) for (const sz of [1000, 20000]) log(`- ${u.replace(/public:public@/, '')} (${sz}B): ${await probe(u, sz)}`);

async function e2e(label, args, eng) {
  log(`\n## 2) الموقع الحقيقي: ${label}`);
  const b = await chromium.launch({ args }); const errs = [];
  const pb = eng === 'webkit' ? await webkit.launch() : eng === 'firefox' ? await firefox.launch() : null;
  const phone = async () => pb ? (await pb.newContext(eng === 'webkit' ? devices['iPhone 13'] : devices['Pixel 7'] ? { viewport: { width: 412, height: 915 } } : {})).newPage() : b.newPage({ viewport: { width: 390, height: 844 } });
  try {
    const art = await b.newPage(); await art.goto(SITE + '?ci=' + Date.now()); await W(2500);
    // توب 10
    const tvh = await art.evaluate(() => window.extTV());
    const tv = await b.newPage(); tv.on('pageerror', e => errs.push('tv ' + e.message));
    let t0 = Date.now(); await tv.setContent(tvh);
    let jl = ''; while (!jl && Date.now() - t0 < 30000) { await W(250); jl = await tv.$eval('#jl', e => e.value).catch(() => '') }
    log(`- توب 10: رابط الحكم جاهز بعد ${Date.now() - t0}ms`);
    const jd = await phone(); jd.on('pageerror', e => errs.push('judge ' + e.message));
    t0 = Date.now(); await jd.goto(jl); let ok = 0;
    while (Date.now() - t0 < 30000) { await W(250); if ((await jd.evaluate(() => document.body.innerText)).includes('متصلة ✓')) { ok = 1; break } }
    log(`- توب 10: جوال الحكم ${ok ? 'اتصل' : 'ما اتصل ❌'} بعد ${Date.now() - t0}ms`);
    let ok2 = 0; while (Date.now() - t0 < 30000) { await W(250); if ((await tv.evaluate(() => document.body.innerText)).includes('جوال الحكم متصل')) { ok2 = 1; break } }
    log(`- توب 10: الشاشة ${ok2 ? 'شافت الحكم' : 'ما شافت الحكم ❌'} بعد ${Date.now() - t0}ms`);
    await jd.click('[data-a=go2]').catch(() => { }); await W(600); await jd.click('[data-a=go]').catch(() => { }); await W(4000);
    const tvt = (await tv.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
    log(`- توب 10: بعد ما بدأ الحكم، الشاشة: ${/السؤال 1/.test(tvt) ? 'طلع السؤال ✓' : 'ما طلع السؤال ❌'} (${tvt.slice(0, 90)})`);
    // ألعاب الجوال
    const pth = await art.evaluate(() => window.dwPartyTV());
    const pt = await b.newPage(); pt.on('pageerror', e => errs.push('party ' + e.message));
    t0 = Date.now(); await pt.setContent(pth);
    let pl = ''; while (!pl && Date.now() - t0 < 30000) { await W(250); pl = await pt.$eval('input.link', e => e.value).catch(() => '') }
    log(`- ألعاب الجوال: الباركود جاهز بعد ${Date.now() - t0}ms`);
    const names = ['فارس', 'خالد', 'سعد', 'نايف'];
    for (const n of names) {
      const ph = await phone(); ph.on('pageerror', e => errs.push('phone ' + e.message));
      const t1 = Date.now(); await ph.goto(pl); let inp = null;
      while (Date.now() - t1 < 30000 && !inp) { await W(250); inp = await ph.$('input') }
      if (inp) { await inp.fill(n); await (await ph.$('button')).click(); log(`- جوال ${n}: صفحة الدخول جاهزة بعد ${Date.now() - t1}ms`) } else log(`- جوال ${n}: ما فتح ❌`);
    }
    t0 = Date.now(); let seen = [];
    while (Date.now() - t0 < 20000) { await W(300); const t = await pt.evaluate(() => document.body.innerText); seen = names.filter(n => t.includes(n)); if (seen.length === names.length) break }
    log(`- ألعاب الجوال: الشاشة شافت ${seen.length}/${names.length} لاعبين بعد ${Date.now() - t0}ms`);
    await pt.evaluate(() => { const b = document.querySelector('button.gm[data-a="bs"]'); b && b.click() }); await W(3000);
    log(`- ألعاب الجوال: بدأت لعبة: ${(await pt.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 70)}`);
    // حكم سين جيم / الجرس
    await art.evaluate(() => __dwA.open({ k: 'zb' })); await W(600);
    await art.evaluate(() => __dwA.jdOpen()); let u = ''; t0 = Date.now();
    while (!u && Date.now() - t0 < 20000) { await W(250); u = await art.evaluate(() => (window.__jd && __jd.url) || '') }
    const ph = await phone(); ph.on('pageerror', e => errs.push('jd ' + e.message));
    t0 = Date.now(); await ph.goto(u); let got = 0;
    while (Date.now() - t0 < 30000) { await W(250); if (await ph.$('[data-i]')) { got = 1; break } }
    log(`- حكم الجرس: الجوال ${got ? 'اتصل وطلعت الأزرار' : 'ما اتصل ❌'} بعد ${Date.now() - t0}ms`);
    if (got) { await ph.evaluate(() => { const b = [...document.querySelectorAll('[data-i]')].find(x => /الصقور/.test(x.textContent)) || document.querySelector('[data-i]'); b.click() }); await W(3000);
      log(`- حكم الجرس: بعد الضغط الشاشة: ${(await art.evaluate(() => document.querySelector('.who')?.innerText || '')).slice(0, 50)}`) }
  } catch (e) { log('❌ خطأ: ' + e.message) }
  log(`- أخطاء الصفحات: ${errs.length ? errs.join(' | ') : 'ولا خطأ'}`);
  await b.close(); if (pb) await pb.close();
}
await e2e('عادي', []);
await e2e('لو سيرفر shiftr طاح', ['--host-resolver-rules=MAP public.cloud.shiftr.io 0.0.0.0']);
await e2e('لو shiftr و emqx طاحوا', ['--host-resolver-rules=MAP public.cloud.shiftr.io 0.0.0.0, MAP broker.emqx.io 0.0.0.0']);
await e2e('لو طاحت كل السيرفرات إلا واحد (mosquitto)', ['--host-resolver-rules=MAP public.cloud.shiftr.io 0.0.0.0, MAP broker.emqx.io 0.0.0.0, MAP broker.hivemq.com 0.0.0.0']);
await e2e('لو jsdelivr طاح', ['--host-resolver-rules=MAP cdn.jsdelivr.net 0.0.0.0']);
await e2e('جوالات آيفون (Safari)', [], 'webkit');
await e2e('جوالات بمتصفح فايرفوكس', [], 'firefox');
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, out.join('\n') + '\n');
fs.writeFileSync('qr-report.md', out.join('\n') + '\n');
process.exit(0);
