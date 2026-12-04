/* DESIGN PROTOTYPE ONLY: static, synthetic data, no backend. Renders the screens chosen by ?screen=... */
const I={
user:'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
mail:'<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-10 6L2 7"/>',
phone:'<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
lock:'<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
eyeoff:'<path d="M9.9 4.2A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.2 3.2M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="m2 2 20 20"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
check:'<path d="M20 6 9 17l-5-5"/>',arrow:'<path d="M5 12h14M12 5l7 7-7 7"/>',back:'<path d="M19 12H5M12 19l-7-7 7-7"/>',
sprout:'<path d="M7 20h10"/><path d="M12 20v-9"/><path d="M12 11C12 7 9 5 5 5c0 4 3 6 7 6z"/><path d="M12 13c0-3.5 2.5-6 7-6 0 3.5-2.5 6-7 6z"/>',
leaf:'<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10z"/><path d="M2 21c0-3 1.9-5.5 5-6"/>',
crown:'<path d="m2 7 4 5 6-8 6 8 4-5-2 12H4z"/>',
users:'<circle cx="10" cy="8" r="4"/><path d="M2 21a8 8 0 0 1 16 0"/><path d="M19 8a3 3 0 0 1 0 5.5M22 20a6 6 0 0 0-3-5.2"/>',
laptop:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20"/>',mega:'<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
pencil:'<path d="M17 3a2.8 2.8 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>',info:'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',x:'<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/>',
add:'<path d="M19 8v6M22 11h-6"/><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>',
shield:'<path d="M20 13c0 5-3.5 7.5-7.7 8.9a1 1 0 0 1-.6 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1.2 1.2 0 0 1 1.5 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
camera:'<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
idcard:'<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="2"/><path d="M14 10h4M14 14h4M5 17c.6-1.5 1.7-2 3-2s2.4.5 3 2"/>',
cal:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
coins:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
receipt:'<path d="M4 2v20l3-2 2.5 2 2.5-2 2.5 2L17 20l3 2V2l-3 2-2.5-2L12 4 9.5 2 7 4z"/><path d="M8 9h8M8 13h8"/>',
upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
home:'<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',doc:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',trash:'<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>'};
const ic=(n,s=22,sw=1.8)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
const q=new URLSearchParams(location.search);
const screen=q.get('screen')||'step1', state=+(q.get('state')||1), sel=q.get('sel')||'hai', photo=q.get('photo')||'preview', idt=q.get('id')||'nida', atype=q.get('type')||'farmer';

const STEPS=['Taarifa Binafsi','Utambulisho na Mahali','Kazi na Aina ya Mwombaji','Aina ya Uanachama','Ada na Malipo','Hakiki na Tuma'];
const BEN=[['users','Mtandao wa Wakulima','Kukutana na wakulima na wadau wengine wa kilimo.'],['sprout','Taarifa na Mafunzo','Pata taarifa na mafunzo kuhusu kilimo na ujasiriamali.'],['laptop','Maombi ya Huduma','Wasilisha maombi ya huduma kupitia akaunti yako.'],['mega','Huduma na Fursa','Pata rasilimali za kilimo na taarifa za huduma na fursa zinazohusika.']];
/* Benefits are copied verbatim from page 2 of FOMU NO 1 YA KUJIUNGA TDSP2026.pdf; wording still needs TDSP approval (D14). Fee amounts are NOT shown. */
const CATS=[['kawaida','Mwanachama wa Kawaida','sprout',['Ushauri wa kawaida','Taarifa za fursa mbalimbali','Ushiriki wa mafunzo ya jumla']],
['hai','Mwanachama Hai','leaf',['Kipaumbele cha kupata fursa','Ushauri wa kitaalamu','Mialiko ya mafunzo maalumu','Uunganishaji wa masoko na wadau']],
['premium','Mwanachama Premium','crown',['Uunganishaji wa moja kwa moja na wadau','Ushauri wa karibu wa kitaalamu','Kipaumbele cha kwanza katika fursa','Utambulisho maalumu wa TDSP']]];
const TYPES=[['farmer','Mkulima'],['livestock','Mfugaji'],['fisher','Mvuvi'],['entre','Mjasiriamali'],['group','Kikundi'],['org','Kampuni/Taasisi'],['other','Nyingine']];
const D={name:'Neema Juma Mushi',gender:'Ke',dob:'14/03/1990',phone:'712 345 678',email:'mwombaji@example.com',region:'Mkoa wa Majaribio',district:'Wilaya ya Majaribio',ward:'Kata ya Majaribio',village:'Mtaa wa Majaribio',occ:'Kilimo cha mahindi na mboga'};
const catName=k=>(CATS.find(c=>c[0]===k)||CATS[1])[1];

const panel=()=>`<aside class="panel"><div class="photo" role="img" aria-label="Wakulima"></div><div class="heroTop"><h1>Kuwa Mwanachama wa <em>TDSP</em></h1><p class="lead">Jiunge na mtandao wa wakulima, wadau na washirika wa sekta ya kilimo.</p></div>
<div class="sideBenefits"><h2 class="benefits-title">Faida za Uanachama</h2><ul class="benefits">${BEN.map(b=>`<li>${ic(b[0],30,1.6)}<div><h3>${b[1]}</h3><p>${b[2]}</p></div></li>`).join('')}</ul></div></aside>`;
const strip=()=>`<section class="strip"><ul>${BEN.map(b=>`<li>${ic(b[0],30,1.6)}<span>${b[1]}</span></li>`).join('')}</ul></section>`;
const crumb=()=>`<div class="crumb"><div class="wrap">Karibu › Akaunti › <b>Jiunge na TDSP</b></div></div>`;
const stepper=n=>`<div class="meta"><span>Hatua <b>${n}</b> ya 6</span><b>${STEPS[n-1]}</b></div><div class="bar"><i style="width:${n/6*100}%"></i></div>
<ol class="steps" aria-label="Hatua za usajili">${STEPS.map((s,i)=>`<li class="${n===i+1?'on':n>i+1?'done':''}"><span class="n">${n>i+1?ic('check',16,3):i+1}</span><span class="l">${s}</span></li>`).join('')}</ol>`;
const head=(t,p)=>`<div class="stepHead"><h2>${t}</h2><p>${p}</p></div>`;
const f=(label,icon,inner,o={})=>`<div class="f"${o.span?' style="grid-column:1/-1"':''}><label>${label}${o.opt?` <span class="opt">(si lazima)</span>`:` <span class="req">*</span>`}</label><span class="ctl ${o.cls||''}">${icon?ic(icon):''}${inner}${o.ok?`<span class="ok">${ic('check',20,2.6)}</span>`:''}</span>${o.err?`<p class="err">${ic('x',16)}${o.err}</p>`:''}${o.help?`<p class="help">${o.help}</p>`:''}</div>`;
const inp=(v,ph,t='text')=>`<input type="${t}" value="${v||''}" placeholder="${ph||''}">`;
const nextBtn=(l='Endelea')=>`<button class="btn" type="button">${l} ${ic('arrow',24)}</button>`;
const backBtn=`<button class="back" type="button">${ic('back',20)} Rudi</button>`;
const have=`<p class="have">Tayari una akaunti? <a href="#">Ingia hapa</a></p>`;
const tbc=(t)=>`<span class="tbc">${ic('clock',14,2.4)} ${t}</span>`;
const dnote=t=>`<div class="dnote">${ic('info',18)}<div><b>Maelezo ya muundo</b> (hayaonekani kwa mwombaji): ${t}</div></div>`;

function photoBox(st){
 if(st==='empty')return `<div class="photo-box"><span class="avatar">${ic('camera',44,1.4)}</span><b>Picha ya mwanachama (passport size)</b><span class="help">Piga picha mpya au chagua kutoka kwenye simu yako. Masharti ya ukubwa na aina ya faili yatathibitishwa na TDSP.</span><div class="row"><span class="upbtn">${ic('camera',20)} Piga picha</span><span class="upbtn plain">${ic('upload',20)} Chagua faili</span></div></div>`;
 if(st==='error')return `<div class="photo-box bad"><span class="avatar">${ic('camera',44,1.4)}</span><p class="err" style="justify-content:center">${ic('x',16)}Faili hili haliwezi kutumika. Tafadhali chagua picha nyingine.</p><div class="row"><span class="upbtn">${ic('upload',20)} Chagua picha nyingine</span></div></div>`;
 if(st==='loading')return `<div class="photo-box"><span class="avatar"><span class="spin" style="border-color:#9bb7a5;border-top-color:var(--color-brand)"></span></span><b>Inapakia picha…</b></div>`;
 return `<div class="photo-box ok"><span class="avatar">${ic('user',54,1.3)}</span><b style="display:flex;gap:.4rem;align-items:center;color:var(--color-brand-dark)">${ic('check',18,3)} Picha imechaguliwa</b><span class="help">picha-ya-mfano.jpg · Hakiki kama uso unaonekana wazi.</span><div class="row"><span class="upbtn">${ic('camera',18)} Badilisha</span><span class="upbtn plain">${ic('trash',18)} Ondoa</span></div></div>`}

function s1(){return stepper(1)+head('Taarifa Binafsi na za Akaunti','Weka taarifa zako kama zinavyoonekana kwenye fomu ya uanachama ya TDSP.')+`<div class="grid two">
${f('Jina Kamili','user',inp(D.name,'Majina yako yote'),{span:1,cls:'good',ok:1})}
<div class="f"><span class="lab">Jinsia <span class="req">*</span></span><div class="seg" style="grid-template-columns:1fr 1fr"><label><input type="radio">Me</label><label class="sel"><input type="radio" checked>${ic('check',18,3)}Ke</label></div></div>
${f('Tarehe ya Kuzaliwa','cal',inp('1990-03-14','siku/mwezi/mwaka','date'),{cls:'good',help:'Inahitajika kama ilivyo kwenye fomu ya karatasi.'})}
${f('Namba ya Simu','phone',`<span class="pre">+255</span>`+inp(D.phone,'Ingiza namba yako','tel'),{span:1,cls:'good',ok:1,help:'Tarakimu 9 baada ya +255.'})}
${f('Barua pepe','mail',inp(D.email,'Ingiza barua pepe yako','email'),{span:1,cls:'good',ok:1,help:'Tutatuma kiungo cha kuthibitisha barua pepe hii.'})}
${f('Nenosiri','lock',`<input type="password" value="Majaribio#2026"><button type="button" class="eye">${ic('eyeoff')}</button>`,{cls:'good',help:'Angalau herufi 8.'})}
${f('Thibitisha Nenosiri','lock',`<input type="password" value="Majaribio#2026"><button type="button" class="eye">${ic('eyeoff')}</button>`,{cls:'good',ok:1})}
<div class="f" style="grid-column:1/-1"><span class="lab">Picha ya Mwanachama (passport size) <span class="req">*</span></span>${photoBox(photo)}</div>
</div>${dnote('Picha na tarehe ya kuzaliwa ni taarifa nyeti. Hazitakusanywa hadi TDSP ithibitishe kusudi, nani anaweza kuziona na muda wa kuzihifadhi (D22, D24). Masharti ya ukubwa/aina ya faili hayajawekwa hadi yathibitishwe.')}
<div class="actions">${nextBtn()}</div>${have}`}
function s2(){const lab={nida:'Namba ya NIDA',kura:'Namba ya Kitambulisho cha Kura',leseni:'Namba ya Leseni ya Udereva'}[idt];
return stepper(2)+head('Utambulisho na Mahali','Chagua kitambulisho kimoja unachotumia, kisha andika mahali unapoishi.')+`<div class="grid">
<div class="group"><h3>Kitambulisho</h3>
<div class="f"><span class="lab">Aina ya kitambulisho <span class="req">*</span></span><div class="idcards" role="radiogroup">${[['nida','NIDA'],['kura','Kura (Mpiga kura)'],['leseni','Leseni ya Udereva']].map(a=>`<label class="${idt===a[0]?'sel':''}"><input type="radio" hidden>${ic('idcard',26,1.6)}${a[1]}</label>`).join('')}</div><p class="help">Si lazima uwe na vyote. Chagua kimoja tu.</p></div>
${f(lab,'idcard',inp('0000000000000000','Andika namba kama ilivyo kwenye kitambulisho'),{cls:'good'})}
<p class="help" style="display:flex;gap:.4rem">${ic('shield',16)}Namba hii ni taarifa nyeti na itaonekana kwa watu walioidhinishwa tu.</p></div>
<div class="group"><h3>Mahali ulipo</h3><div class="grid two">
${f('Mkoa','',inp(D.region,'Andika mkoa'),{cls:'good'})}${f('Wilaya','',inp(D.district,'Andika wilaya'),{cls:'good'})}
${f('Kata','',inp(D.ward,'Andika kata'),{cls:'good'})}${f('Kijiji / Mtaa','',inp(D.village,''),{opt:1})}</div>
<p class="help">Andika majina kama yanavyojulikana. Orodha za kuchagua (mkoa, wilaya, kata zinazotegemeana) zitaongezwa TDSP ikitoa data rasmi.</p></div></div>
${dnote('Kama kitambulisho ni lazima kwa kila mwombaji, aina zipi zinakubalika, na nani anaweza kuona namba (D23). Hakuna nakala ya kitambulisho inayopakiwa.')}
<div class="actions">${nextBtn()}${backBtn}</div>${have}`}
function s3(){return stepper(3)+head('Kazi na Aina ya Mwombaji','Tuambie unafanya kazi gani na wewe ni mwombaji wa aina gani.')+`<div class="grid">
${f('Kazi / Shughuli Kuu','',inp(D.occ,'Mfano: kilimo cha mahindi'),{cls:'good',help:'Eleza kwa kifupi kazi yako kuu.'})}
<div class="f"><span class="lab">Aina ya mwombaji <span class="req">*</span></span><div class="chips" role="radiogroup">${TYPES.map(t=>`<label class="${atype===t[0]?'sel':''}"><span class="rd"></span>${t[1]}</label>`).join('')}</div></div>
${atype==='other'?f('Taja aina yako','',inp('Mfugaji nyuki','Eleza'),{cls:'good'}):''}</div>
<div class="actions">${nextBtn()}${backBtn}</div>${have}`}

function catCard(k,n,i,b,s){const on=s===k;return `<label class="cat ${on?'sel':''}"><input type="radio" name="c" ${on?'checked':''}><span class="radioTop">${on?ic('check',16,3.4):''}</span>
<div class="top"><span class="ic">${ic(i,24)}</span><div><h3>${n}</h3><span class="sub">Aina ya uanachama inayoombwa</span></div></div>
<ul class="ben">${b.map(x=>`<li>${ic('check',16,3)}<span>${x}</span></li>`).join('')}</ul>
<div class="terms"><div>${ic('coins',16)}<span><b>Ada:</b> itathibitishwa na TDSP</span></div><div>${ic('cal',16)}<span><b>Muda:</b> utathibitishwa na TDSP</span></div></div>
<span class="pick pickrow"><span class="radio"></span>${on?'Imechaguliwa':'Chagua aina hii'}</span></label>`}
function s4(){return stepper(4)+head('Chagua Aina ya Uanachama','Chagua aina ya uanachama unayotaka kuomba. Unaweza kulinganisha chaguzi hapa chini.')+`
<fieldset class="cats">${CATS.map(c=>catCard(c[0],c[1],c[2],c[3],sel)).join('')}</fieldset>
<div class="note info" style="background:#e8f0fb;border-color:#c9dcf5;color:#143a6b">${ic('info',20)}<div><b>Muhimu:</b> Ada, muda wa uanachama, upyaishaji na manufaa kamili vitathibitishwa na TDSP kwa mujibu wa Katiba na sera zilizoidhinishwa. Manufaa yaliyoorodheshwa yamenakiliwa kutoka kwenye fomu ya karatasi. Hatua hii inarekodi aina ya uanachama unayoomba (kifurushi cha uanachama), si uamuzi wa kukupokea.</div></div>
${dnote('Fomu ya karatasi inaonyesha ada za kila mwaka kwa aina zote tatu; kiasi hakionyeshwi hapa hadi TDSP ithibitishe (D2, D3). Ada za huduma (barua ya utambulisho, 2% ya mradi, 2% ya uunganishaji) hazihusiani na usajili huu.')}
<div class="actions">${nextBtn()}${backBtn}</div>${have}`}

function s5(){return stepper(5)+head('Ada na Malipo','Muhtasari wa ada za uanachama ulioomba na jinsi ya kulipa.')+`<div class="pay">
<div class="dnote">${ic('info',18)}<div><b>Muundo wa baadaye, haufanyi kazi.</b> Sehemu hii itawashwa tu baada ya TDSP kuthibitisha ada na njia za malipo kwa maandishi (D2, D3, D4, D30).</div></div>
<dl class="rows"><dt>Aina ya uanachama iliyochaguliwa</dt><dd><b>${catName(sel)}</b></dd>
<dt>Ada ya uanachama</dt><dd>${tbc('Itathibitishwa')}</dd>
<dt>Ada ya kujiunga (kama inatumika)</dt><dd>${tbc('Itathibitishwa')}</dd>
<dt>Jumla ya kulipa</dt><dd><b>—</b></dd>
<dt>Kipindi cha uanachama</dt><dd>${tbc('Kitathibitishwa')}</dd></dl>
<div class="locked">${ic('lock',22)}<div><b style="color:var(--color-ink)">Maelekezo ya malipo</b><br>Njia za malipo (benki na simu) zitaonekana hapa pale tu TDSP itakapozithibitisha rasmi. Usilipe kabla ya kupata maelekezo rasmi.</div></div>
<div class="grid two disabled" aria-disabled="true">
${f('Namba ya muamala','receipt',inp('','Itapatikana baada ya malipo'),{opt:1})}${f('Tarehe ya malipo','cal',inp('','siku/mwezi/mwaka','date'),{opt:1})}
<div class="f" style="grid-column:1/-1"><span class="lab">Uthibitisho wa malipo (risiti, picha au PDF)</span><div class="photo-box">${ic('upload',30,1.6)}<span class="help">Kupakia uthibitisho hakuthibitishi malipo. TDSP itahakiki kwanza.</span></div></div></div>
<div class="locked" style="border-style:solid">${ic('receipt',22)}<div><b style="color:var(--color-ink)">Risiti rasmi ya TDSP</b><br>Itatolewa na TDSP baada ya malipo kuhakikiwa. Namba ya risiti inajazwa na mtumishi wa TDSP, si mwombaji. Hadi itolewe: "Namba ya risiti: —".</div></div>
</div>${dnote('Hakuna malipo ya mtandaoni, control number wala gateway. Kama malipo yanafanyika kabla ya kutuma ombi au baada ya TDSP kupitia ombi ni uamuzi wa TDSP (D30); hali ya "Inasubiri malipo" imeundwa kwa chaguo la pili.')}
<div class="actions">${nextBtn()}${backBtn}</div>${have}`}

const DECL=['Nitazingatia Katiba, Kanuni na Taratibu za TDSP.','Nitalipa ada zote kwa wakati.','Sitafanya mawasiliano ya moja kwa moja na mdau niliyeunganishwa naye kupitia TDSP kwa lengo la kuikwepa TDSP.','Nitatambua mchango wa TDSP katika fursa yoyote nitakayopata kupitia taasisi hii.','Sitatoa taarifa za uongo kwa TDSP.','Nitaheshimu viongozi, watumishi na wanachama wengine.','Nakubali kuwa kutolipa ada au kukiuka masharti kunaweza kusababisha kusimamishwa au kufutiwa uanachama.'];
const TAMKO=['Nimeelewa kuwa TDSP si taasisi ya mikopo.','Nimeelewa kuwa TDSP ni taasisi ya uwezeshaji, mafunzo, ushauri na uunganishaji wa wadau.','Nimeelewa kuwa kupata mkopo, ufadhili, ruzuku au uwekezaji si haki ya moja kwa moja bali hutegemea tathmini ya wadau husika.','Nakubali masharti yote ya uanachama wa TDSP.'];
const chk=(t,on=true)=>`<label class="check ${on?'on':''}"><span class="bx">${on?ic('check',16,3.4):''}</span><span>${t}</span></label>`;
const sec=(t,rows,ed=true)=>`<section class="sec"><header><h3>${t}</h3>${ed?`<a class="edit" href="#">${ic('pencil',16)} Hariri</a>`:''}</header><dl>${rows.map(r=>`<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('')}</dl></section>`;
function s6(mode){return stepper(6)+head('Hakiki, Ahadi na Tuma','Hakiki taarifa zako na usome ahadi kabla ya kutuma ombi.')+`<div class="review">
<section class="sec"><header><h3>Taarifa binafsi</h3><a class="edit" href="#">${ic('pencil',16)} Hariri</a></header><div class="catSum"><span class="thumb">${ic('user',30,1.3)}</span><div><b>${D.name}</b><div class="help">${D.gender} · Alizaliwa ${D.dob}</div></div></div><dl><dt>Simu</dt><dd>+255 ${D.phone}</dd><dt>Barua pepe</dt><dd>${D.email}</dd></dl></section>
${sec('Utambulisho na mahali',[['Kitambulisho','NIDA •••••••••••• 0000'],['Mahali',[D.village,D.ward,D.district,D.region].join(', ')]])}
${sec('Kazi na aina ya mwombaji',[['Shughuli kuu',D.occ],['Aina','Mkulima']])}
<section class="sec"><header><h3>Aina ya uanachama inayoombwa</h3><a class="edit" href="#">${ic('pencil',16)} Hariri</a></header><div class="catSum"><span class="ic">${ic((CATS.find(c=>c[0]===sel)||CATS[1])[2],24)}</span><div><b>${catName(sel)}</b><div class="help">Ombi la aina hii, linasubiri uthibitisho wa TDSP</div></div></div><dl><dt>Ada</dt><dd>${tbc('Itathibitishwa na TDSP')}</dd><dt>Muda</dt><dd>${tbc('Utathibitishwa na TDSP')}</dd></dl></section>
${sec('Ada na malipo',[['Hali','Hakuna malipo yaliyowasilishwa'],['Maelekezo','TDSP itakujulisha baada ya kupitia ombi']],false)}
<section class="sec"><header><h3>Ahadi ya Mwanachama</h3></header><div class="decl"><p><b>Mimi ${D.name} nakubali kwamba:</b></p><ul>${DECL.map(d=>`<li>${d}</li>`).join('')}</ul><h4>Masharti ya kisheria na kimkakati</h4><p>Maneno kamili ya masharti ya fomu (ukurasa 4) yataingizwa hapa bila mabadiliko baada ya mapitio ya kisheria ya TDSP.</p></div></section>
<div class="f"><span class="lab">Tamko la Mwanachama</span><div style="display:grid;gap:.5rem">${TAMKO.map(t=>chk(t,mode!=='unchecked')).join('')}${chk('Nathibitisha kuwa taarifa nilizotoa ni za kweli. Naelewa kuwa zitatumika kwa madhumuni ya uanachama na tathmini ya ombi, na TDSP itazihifadhi kwa usalama na kuzifikia kwa watu walioidhinishwa tu.',mode!=='unchecked')}</div>${mode==='unchecked'?`<p class="err">${ic('x',16)}Tafadhali kubali kila tamko kabla ya kutuma ombi.</p>`:''}</div>
<div class="locked">${ic('shield',22)}<div><b style="color:var(--color-ink)">Sehemu za TDSP</b><br>Afisa wa TDSP, shahidi na muhuri rasmi hujazwa na TDSP wakati wa kupokelewa rasmi, si wewe. Huhitaji kutafuta shahidi unapotuma ombi mtandaoni.</div></div>
<div class="note info">${ic('shield',20)}<div><b>Kutuma ombi hakukufanyi mwanachama.</b> TDSP inahakiki kila ombi. Ni waombaji waliopokelewa rasmi tu wanaokuwa wanachama hai na kupewa namba ya uanachama.</div></div>
${dnote('Maneno ya Ahadi na Tamko yametoka kwenye fomu (ukurasa 3–4) bila kubadilishwa; yanasubiri mapitio ya kisheria kabla ya kuwa ridhaa ya kidijitali (D15, D27). Shahidi, afisa na muhuri: D25, D26.')}
</div><div class="actions"><button class="btn" type="button">${ic('add',24)} Tuma Ombi la Uanachama</button>${backBtn}</div>${have}`}

const TRACK=['Ombi','Malipo','Uhakiki wa malipo','Uamuzi wa kupokelewa','Mwanachama hai'];
const ST={
1:{pos:0,c:['c-info','Rasimu'],t:'Ombi lako bado halijatumwa',p:'Umeanza kujaza ombi lakini hujalituma. Rudi uendelee kujaza, kisha tuma.',a:'Endelea kujaza ombi'},
2:{pos:0,c:['c-info','Ombi limetumwa'],t:'Ombi lako limepokelewa',p:'TDSP inakagua taarifa zako. Hakuna kitendo kinachohitajika kwa sasa.'},
3:{pos:1,c:['c-wait','Inasubiri malipo'],t:'Subiri maelekezo rasmi ya malipo',p:'TDSP itakujulisha ada na njia za malipo zikishaidhinishwa. Usilipe kabla ya kupata maelekezo rasmi. Maelekezo yakipatikana, utalipa na kupakia uthibitisho hapa.'},
4:{pos:2,c:['c-wait','Uthibitisho wa malipo umetumwa'],t:'Tumepokea uthibitisho wako wa malipo',p:'Uthibitisho umepokelewa. Haimaanishi malipo yamekubaliwa wala kwamba wewe ni mwanachama.'},
5:{pos:2,c:['c-wait','Malipo yanahakikiwa'],t:'Malipo yako yanahakikiwa',p:'Afisa wa TDSP analinganisha uthibitisho wako na rekodi za malipo. Hakuna kitendo kinachohitajika.'},
6:{pos:2,bad:1,c:['c-bad','Malipo yanahitaji marekebisho'],t:'Malipo hayakuthibitishwa',p:'Sababu kutoka TDSP: (itaonyeshwa hapa). Tafadhali sahihisha na uwasilishe tena uthibitisho.',a:'Wasilisha tena uthibitisho'},
7:{pos:3,c:['c-wait','Malipo yamethibitishwa'],t:'Malipo yako yamethibitishwa',p:'Hatua inayofuata ni uamuzi rasmi wa kukupokea. Namba ya risiti rasmi ya TDSP: — (itaonyeshwa ikitolewa).'},
8:{pos:3,c:['c-wait','Inasubiri uamuzi wa kupokelewa'],t:'Ombi lako linasubiri uamuzi rasmi',p:'Uamuzi wa kupokea wanachama unafanywa na mamlaka iliyoidhinishwa ya TDSP. Tutakujulisha matokeo.'},
9:{pos:4,c:['c-ok','Umekubaliwa'],t:'Ombi lako limekubaliwa',p:'Uamuzi wa kukupokea umerekodiwa. TDSP inakamilisha uanzishaji wa uanachama wako na kukupa namba ya mwanachama.'},
10:{pos:4,done:1,c:['c-ok','Uanachama hai'],t:'Karibu TDSP. Uanachama wako ni hai',p:'Namba ya mwanachama: TDSP/0001/2026 (mfano). Sasa unaweza kufungua Dashibodi ya Mwanachama.',a:'Fungua Dashibodi ya Mwanachama'},
11:{pos:3,bad:1,c:['c-bad','Ombi halikukubaliwa'],t:'Ombi lako halikukubaliwa',p:'Sababu kutoka TDSP: (itaonyeshwa hapa). Unaweza kuwasiliana na TDSP kwa maelezo zaidi.',a:'Wasiliana na TDSP'}};
function status(n){const s=ST[n];const dn=s.done;return `<div class="stat"><div style="display:flex;justify-content:space-between;gap:.6rem;flex-wrap:wrap;align-items:center"><span class="chip ${s.c[0]}">${s.c[1]}</span><span class="help">Namba ya ombi: APP-2026-XXXXXXXX (mfano)</span></div>
<ol class="track">${TRACK.map((t,i)=>{const d=i<s.pos||(dn&&i<=s.pos);const cl=d?'done':i===s.pos?(s.bad?'bad':'on'):'';return `<li class="${cl}"><span class="n">${d?ic('check',16,3):(cl==='bad'?ic('x',16,3):i+1)}</span><span>${t}</span></li>`}).join('')}</ol>
<h3>${s.t}</h3><p>${s.p}</p>${s.a?`<div class="actions" style="margin:0"><button class="btn" type="button" style="max-width:none;margin:0">${s.a}</button></div>`:''}
${!dn?`<div class="lock">${ic('lock',20)}<span>Dashibodi ya Mwanachama itafunguka baada ya malipo kuthibitishwa, uamuzi rasmi wa kukupokea kurekodiwa na uanachama kuwa hai.</span></div>`:''}</div>`}

function mnum(){return `${crumb()}<div class="wrap"><div class="page" style="max-width:62rem"><h1 style="font-size:1.6rem;color:var(--color-forest);margin-bottom:.8rem">Namba ya Ombi na Namba ya Mwanachama (muundo)</h1><div class="mnum"><div class="twocol">
<div class="stat"><span class="chip c-info" style="width:fit-content">Inatolewa ombi likitumwa</span><h3>Namba ya ombi</h3><div class="segs"><div class="seg2"><b style="font-size:1.3rem">APP-2026-XXXXXXXX</b><span>Kumbukumbu ya ombi (mfano)</span></div></div><p class="help">Humtambulisha mwombaji kabla ya kupokelewa. Si namba ya mwanachama.</p></div>
<div class="stat"><span class="chip c-wait" style="width:fit-content">Bado haijatolewa</span><h3>Namba ya mwanachama</h3><div class="segs mn pending"><div class="seg2"><b>TDSP</b><span>Taasisi</span></div><span class="slash">/</span><div class="seg2"><b>····</b><span>Mfululizo</span></div><span class="slash">/</span><div class="seg2"><b>····</b><span>Mwaka</span></div></div><p class="help">Hutolewa tu baada ya uamuzi rasmi wa kupokea na uanzishaji wa uanachama. Haitolewi kwa mwombaji anayesubiri au aliyekataliwa.</p></div></div>
<div class="stat"><h3>Baada ya kupokelewa (mfano)</h3><div class="segs"><div class="seg2"><b>TDSP</b><span>Taasisi</span></div><span class="slash">/</span><div class="seg2"><b>0001</b><span>Mfululizo</span></div><span class="slash">/</span><div class="seg2"><b>2026</b><span>Mwaka</span></div></div>
<dl class="ref" style="margin-top:.5rem"><dt>Tarehe ya ombi</dt><dd>Siku ombi linapotumwa</dd><dt>Tarehe ya kupokelewa</dt><dd>Siku uamuzi rasmi unaporekodiwa</dd><dt>Mwaka wa uanachama</dt><dd>${tbc('Utathibitishwa na TDSP')}</dd></dl></div>
<div class="stat"><h3>Kanuni zinazopendekezwa (kwa uthibitisho wa TDSP)</h3><ol class="next"><li>Namba ya ombi hutolewa na hifadhidata ombi linapotumwa; ni ya kipekee.</li><li>Namba ya mwanachama hutolewa na hifadhidata (kaunta salama inayostahimili maombi ya wakati mmoja), tu baada ya uamuzi wa kupokea kurekodiwa.</li><li>Hakuna namba kwa ombi linalosubiri, lililokataliwa au lisilokamilika.</li><li>Tarehe ya ombi na tarehe ya kupokelewa ni sehemu tofauti.</li><li>Mwaka ni mwaka wa kupokelewa, ikiwa TDSP itathibitisha. Je, namba huanza upya kila mwaka na namba za karatasi zilizopo zinaendelezwa? (D11, D28)</li></ol></div></div></div></div>`}

function photostates(){return `<div class="sheet"><h2 class="full">Hali za kupakia picha ya mwanachama</h2>${['empty','loading','preview','error'].map(s=>`<div class="stat"><b>${{empty:'Tupu',loading:'Inapakia',preview:'Imechaguliwa (hakiki, badilisha, ondoa)',error:'Hitilafu ya uthibitisho'}[s]}</b>${photoBox(s)}</div>`).join('')}</div>`}

function cardWrap(inner,title='Jiunge na TDSP',sub='Jaza taarifa zako kujiunga na TDSP na upate huduma, taarifa na fursa mbalimbali.'){return `${crumb()}<div class="wrap stage">${panel()}<section class="card"><div class="cardHead"><span class="circle">${ic('add',32,1.6)}</span><div><h2>${title}</h2><p>${sub}</p></div></div>${inner}</section>${strip()}</div>`}
const bnav=()=>`<nav class="bnav" aria-label="Menyu ya chini"><ul>${[['home','Karibu'],['grid','Huduma'],['sprout','Fursa'],['doc','Habari'],['user','Akaunti']].map((x,i)=>`<li class="${i===4?'on':''}">${ic(x[0],26,2)}<span>${x[1]}</span></li>`).join('')}</ul></nav>`;
const M={step1:()=>cardWrap(s1()),step2:()=>cardWrap(s2()),step3:()=>cardWrap(s3()),step4:()=>cardWrap(s4()),step5:()=>cardWrap(s5()),step6:()=>cardWrap(s6('')),step6err:()=>cardWrap(s6('unchecked')),
status:()=>`${crumb()}<div class="wrap"><div class="page"><h1 style="font-size:1.7rem;color:var(--color-forest);margin-bottom:.8rem">Hali ya Ombi la Uanachama</h1>${status(state)}</div></div>`,
statusall:()=>`${crumb()}<div class="sheet"><h2 class="full">Hali 11 za ombi na uanachama (muundo pekee)</h2>${[1,2,3,4,5,6,7,8,9,10,11].map(n=>`<div>${status(n)}</div>`).join('')}</div>`,
membernumber:mnum,photostates:()=>`${crumb()}${photostates()}`};
document.getElementById('app').innerHTML=(M[screen]||M.step1)()+bnav();
if(q.get('ribbon')==='0')document.getElementById('ribbon').remove();
