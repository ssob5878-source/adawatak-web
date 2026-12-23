// Loaded only on server-backed tool pages, after engine.js and before runtime.js.
(()=>{
const pdf=(multi=false)=>filefield(multi?'ملفات PDF / PDF files':'ملف PDF / PDF file',multi,'.pdf,application/pdf');
const pages=(v='all')=>t('الصفحات: all أو 1,3-5 / Pages: all or 1,3-5',v,'text');
const pos=(v='center')=>s('الموضع / Position',['center','top-left','top-center','top-right','bottom-left','bottom-center','bottom-right'],v);
const str=(a,b='')=>t(a,b,'text');
// Health-only retry for sleeping free instances. Never retry the file upload automatically.
async function timedFetch(url,options,timeout){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeout);try{const response=await fetch(url,{...options,signal:controller.signal});const body=await response.arrayBuffer();return new Response(body,{status:response.status,headers:response.headers})}finally{clearTimeout(timer)}}
async function serverHealth(origin){for(let attempt=0;attempt<2;attempt++){try{const h=await timedFetch(origin+'/api/health',{cache:'no-store',credentials:'omit'},attempt===0?55000:65000);if(!h.ok)throw Error('health');const cfg=await h.json();if(cfg.status!=='ok'||!Number.isSafeInteger(cfg.max_file_bytes)||cfg.max_file_bytes<1)throw Error('health');return cfg}catch{if(attempt===0)await new Promise(resolve=>setTimeout(resolve,1500))}}err('تعذّر الاتصال بخادم المعالجة؛ حاول مرة أخرى بعد قليل / Processing service is unavailable. Please retry shortly.')}
async function remote(op,fields,values){
 let files=[],args=[];for(let j=0;j<fields.length;j++){const f=fields[j],v=values[j];if(f.type==='file')files.push(v);else if(f.type==='files')files.push(...v);else args.push(String(v))}
 const origin=globalThis.ADAWATAK_API_ORIGIN||'';
 let limit=origin?4*1024*1024:20*1024*1024;
 if(files.length>10||files.reduce((a,x)=>a+x.size,0)>limit)err('الحجم الإجمالي أكبر من '+(limit/1024/1024)+' ميغابايت؛ اختر ملفات أصغر / Combined files exceed '+(limit/1024/1024)+' MiB. Choose smaller files.');
 if(origin){
   const cfg=await serverHealth(origin);limit=Math.min(limit,cfg.max_file_bytes)
 }
 if(files.length>10||files.reduce((a,x)=>a+x.size,0)>limit)err('الحجم الإجمالي يتجاوز '+(limit/1024/1024)+' ميغابايت / Total files exceed '+(limit/1024/1024)+' MiB');
 let response;try{response=await timedFetch(origin+'/api/process/'+op,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({files:await Promise.all(files.map(async x=>b64(await bytes(x)))),args}),cache:'no-store',credentials:'omit'},55000)}catch{err('خدمة المعالجة غير متاحة حالياً / Processing service unavailable')}
 if(!response.ok){let msg;try{msg=(await response.json()).error}catch{}err(msg||'خدمة المعالجة غير متاحة / Processing service unavailable')}
 if((response.headers.get('content-type')||'').includes('application/json'))return response.json();
 const name=(response.headers.get('content-disposition')||'').match(/filename="([a-zA-Z0-9._-]+)"/)?.[1];if(!name)err('Invalid server response');const blob=await response.blob();if(op==='pdf-text-extract')return {downloads:[{blob,name}],text:await blob.text()};return {blob,name};
}
function reg(id,fields){if(tools[id])delete tools[id];add(id,fields,(...v)=>remote(id,fields,v))}
reg('pdf-merge',[pdf(true)]);reg('pdf-split',[pdf(),pages('1-2')]);reg('pdf-reorder',[pdf(),pages('2,1')]);reg('pdf-delete',[pdf(),pages('2')]);reg('pdf-rotate',[pdf(),pages(),s('الزاوية / Angle (degrees)',['90','180','270'])]);
reg('pdf-watermark',[pdf(),pages(),str('نص العلامة المائية / Watermark text','نسخة / COPY'),pos(),f('العتامة 0.1–1 / Opacity 0.1–1',0.3)]);
reg('pdf-stamp',[pdf(),pages(),str('نص الختم / Stamp text','معتمد / APPROVED'),pos('top-right'),f('العتامة 0.1–1 / Opacity 0.1–1',1)]);
reg('pdf-page-number',[pdf(),pages(),pos('bottom-center'),f('الرقم الأول / Start number',1)]);reg('pdf-metadata',[pdf()]);reg('pdf-edit-metadata',[pdf(),str('العنوان / Title'),str('المؤلف / Author'),str('الموضوع / Subject')]);
reg('pdf-to-image',[pdf(),pages(),s('الدقة DPI / Resolution DPI',['72','120','150','180'],'120')]);reg('pdf-text-extract',[pdf(),pages()]);
reg('pdf-crop',[pdf(),pages(),f('يسار (نقطة) / Left (pt)',12),f('أعلى (نقطة) / Top (pt)',12),f('يمين (نقطة) / Right (pt)',12),f('أسفل (نقطة) / Bottom (pt)',12)]);
reg('pdf-page-size',[pdf()]);reg('pdf-n-up',[pdf(),s('صفحات لكل ورقة / Pages per sheet',['2','4'])]);reg('pdf-insert-blank',[pdf(),f('قبل الصفحة رقم / Insert before page',2)]);reg('pdf-booklet',[pdf()]);reg('qr-scan',[filefield('صورة QR / QR image',false,'image/png,image/jpeg,image/webp')]);reg('pdf-text',[t('النص العربي أو الإنجليزي / Arabic or English text','مرحباً بك في أدواتك\nHello from ADAWATAK')]);
})();
