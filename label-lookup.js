/* Label reading and internet product lookup for GI diary.
 * Photos are processed locally. Only a product name / barcode is sent to Open Food Facts.
 */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const endpoint='https://world.openfoodfacts.org';
const fields='code,product_name,product_name_ru,brands,quantity,product_quantity,product_quantity_unit,serving_size,nutriments,ingredients_text,ingredients_text_ru,nutrition_data_per,countries_tags,lc,stores';
let currentSource=null,latestOcr='',searchBusy=false,ocrBusy=false;
function status(msg){$('labelStatus').textContent=msg}
function numeric(raw){
 if(raw==null||String(raw).trim()==='')return null;
 const n=Number(String(raw).replace(/\s/g,'').replace(',','.'));
 return Number.isFinite(n)&&n>=0?n:null
}
function fmt(n){return Math.round(n*10)/10}
function gramsFromText(raw,strict=false){
 const text=String(raw||'').replace(/\u00a0/g,' ');
 const multi=/(?:^|[\s(:])([1-9]\d?)\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*(кг|kg|гр|г|g)(?=$|[\s,;.:)\]])/i;
 const group=text.match(multi);
 if(group){const unit=group[3].toLowerCase();const total=Number(group[1])*numeric(group[2])*(unit==='кг'||unit==='kg'?1000:1);if(total>0&&total<=100000)return fmt(total)}
 const strong=/(?:масса\s*нетто|вес\s*нетто|масса|вес|net\s*(?:weight|wt)?|weight|netto|nett[o]?)\s*[:\-—]?\s*(\d+(?:[.,]\d+)?)\s*(кг|kg|гр|г|g)(?=$|[\s,;.:)\]])/i;
 let m=text.match(strong);
 if(!m&&!strict)m=text.match(/(?:^|[\s(:])(\d+(?:[.,]\d+)?)\s*(кг|kg|гр|г|g)(?=$|[\s,;.:)\]])/i);
 if(!m)return null;
 const amount=numeric(m[1]),unit=m[2].toLowerCase();
 const g=amount*(unit==='кг'||unit==='kg'?1000:1);
 return g>0&&g<=100000?fmt(g):null
}
function weightFromProduct(product){
 const q=String(product.product_quantity||'');
 const unit=String(product.product_quantity_unit||'').toLowerCase();
 if(unit==='g'||unit==='г'||unit==='kg'||unit==='кг'){
  const n=numeric(q);
  if(n>0&&n<=100000)return fmt(n*(unit==='kg'||unit==='кг'?1000:1))
 }
 return gramsFromText(product.quantity)
}
function macrosFromProduct(product){
 const n=product.nutriments||{};
 const p=numeric(n.proteins_100g),f=numeric(n.fat_100g),c=numeric(n.carbohydrates_100g);
 if(p===null||f===null||c===null||[p,f,c].some(x=>x>100))return null;
 const k=numeric(n['energy-kcal_100g']);
 return {p:fmt(p),f:fmt(f),c:fmt(c),kcal:k!==null&&k<1500?fmt(k):null}
}
function validBarcode(raw){
 const value=String(raw||'').replace(/\s/g,'');
 if(!/^\d{8,14}$/.test(value))return false;
 if(value.length===8||value.length===12||value.length===13||value.length===14){
  const digits=Array.from(value,Number);const check=digits.pop();
  let sum=0;
  for(let i=digits.length-1,weight=3;i>=0;i--,weight=weight===3?1:3)sum+=digits[i]*weight;
  return (10-(sum%10))%10===check
 }
 return false
}
function barcodeFromText(text){
 for(const m of String(text||'').matchAll(/(?:^|\D)(\d[\d\s-]{6,23}\d)(?=\D|$)/g)){
  const s=m[1].replace(/[^\d]/g,'');
  if(validBarcode(s))return s
 }
 return null
}
function macrosFromLabel(text){
 // Only parse lines when a "per 100 g" heading is visible. Otherwise the label
 // might list serving-size values that must not be used as per-100-g numbers.
 if(!/(?:(?:на|в|per|pour|pro)\s*100\s*(?:г(?:р(?:амм)?)?|g|мл|ml)(?=$|[\s,;.:)\]])|(?:пищевая\s+ценность[\s\S]{0,40}100\s*(?:г|g|мл|ml)))/i.test(text))return null;
 function find(re){
  const match=String(text).match(re);return match?numeric(match[1]):null
 }
 const p=find(/(?:белки|белка|белок|proteins?)\s*[:\-—.]?\s*(\d{1,3}(?:[.,]\d+)?)/i);
 const f=find(/(?:жиры|жиров|fat|lipids?)\s*[:\-—.]?\s*(\d{1,3}(?:[.,]\d+)?)/i);
 const c=find(/(?:углеводы|углеводов|carbohydrates?)\s*[:\-—.]?\s*(\d{1,3}(?:[.,]\d+)?)/i);
 if([p,f,c].some(x=>x===null||x>100))return null;
 return {p:fmt(p),f:fmt(f),c:fmt(c),kcal:null}
}
function productLabel(p){
 return (p.product_name_ru||p.product_name||'Товар без названия')+(p.brands?', '+p.brands:'')
}
function safeExternalLink(query){
 const a=$('labelExternalSearch');
 if(!query||!String(query).trim()){a.hidden=true;a.removeAttribute('href');return}
 a.href='https://www.google.com/search?q='+encodeURIComponent(String(query).trim()+' состав БЖУ');
 a.hidden=false
}
function applySource(source){
 currentSource=source;
 if(source.netWeightGrams)$('foodNetWeight').value=String(source.netWeightGrams);
 if(source.name)$('labelProductName').value=source.name;
 if(source.barcode)$('labelBarcode').value=source.barcode;
 const nutrition=window.GIDiaryNutrition;
 const applied=source.macros?nutrition?.applyProduct?.({name:source.name,per100:source.macros}):false;
 const desc=$('labelSelected');
 desc.replaceChildren();
 const intro=document.createElement('span');
 intro.textContent=(source.name||'Этикетка')+(source.netWeightGrams?' · масса нетто '+source.netWeightGrams+' г':'')+(source.macros?' · Б '+source.macros.p+' / Ж '+source.macros.f+' / У '+source.macros.c+' г на 100 г':'');
 desc.append(intro);
 if(source.url){
  const a=document.createElement('a');a.textContent=' · Открыть источник';a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';desc.append(a)
 }
 if(source.ingredients){
  const d=document.createElement('div');d.className='small';d.textContent='Состав: '+source.ingredients;desc.append(d)
 }
 status(
  (source.source==='openfoodfacts'?'Данные из Open Food Facts. ':source.source==='label'?'Данные со снимка этикетки. ':'')+
  (applied?'БЖУ подставлены на 100 г. ':'БЖУ не определены — введи их вручную. ')+
  'Проверь продукт, вес и состав. В поле «Вес блюда» укажи именно съеденное количество.'
 );
}
function productToSource(p){
 const code=String(p.code||'').replace(/\D/g,'');
 return {source:'openfoodfacts',name:productLabel(p),barcode:code||null,
  url:code?endpoint+'/product/'+encodeURIComponent(code):null,
  ingredients:p.ingredients_text_ru||p.ingredients_text||'',
  netWeightGrams:weightFromProduct(p),macros:macrosFromProduct(p)}
}
function drawResults(products){
 const root=$('labelResults');root.replaceChildren();
 const russian=p=>Array.isArray(p.countries_tags)&&p.countries_tags.some(x=>/^(?:en:)?(?:russia|россия)$/i.test(String(x)));
 const good=products.filter(p=>p&&typeof p==='object').sort((a,b)=>{
  const score=p=>(russian(p)?4:0)+(p.product_name_ru?2:0)+(macrosFromProduct(p)?1:0);
  return score(b)-score(a)
 });
 if(!good.length){status('В Open Food Facts товар не найден. Попробуй другое название, штрихкод или найди данные производителя по внешней ссылке.');return}
 for(const p of good.slice(0,8)){
  const data=productToSource(p),item=document.createElement('div');item.className='label-result';
  const info=document.createElement('div');info.className='label-result-title';info.textContent=data.name;item.append(info);
  const details=document.createElement('div');details.className='small';details.textContent=[
   russian(p)?'Карточка для рынка РФ':'',
   data.barcode?'Штрихкод '+data.barcode:'',
   data.netWeightGrams?'Нетто '+data.netWeightGrams+' г':'Масса нетто не указана',
   data.macros?'Б '+data.macros.p+' / Ж '+data.macros.f+' / У '+data.macros.c+' (на 100 г)':'БЖУ отсутствуют'
  ].filter(Boolean).join(' · ');
  item.append(details);
  const choose=document.createElement('button');choose.type='button';choose.className='secondary';choose.textContent='Выбрать этот товар';
  choose.onclick=()=>applySource(data);
  item.append(choose);root.append(item)
 }
 status('Найдено '+good.length+' вариантов. Выбери точный товар, сравнив название, производителя и вес упаковки.')
}
async function loadJSON(url){
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),16000);
 try{
  const r=await fetch(url,{signal:ctl.signal,mode:'cors'});
  if(!r.ok)throw Error('HTTP '+r.status);
  return await r.json()
 }finally{clearTimeout(timer)}
}
async function searchProducts(mode){
 if(searchBusy)return;
 const barcode=$('labelBarcode').value.replace(/\D/g,''),query=$('labelProductName').value.trim()||$('food').value.trim();
 if(mode==='barcode'&&!validBarcode(barcode)){status('Укажи корректный штрихкод EAN/UPC (8, 12, 13 или 14 цифр).');return}
 if(mode==='name'&&query.length<3){status('Укажи название товара не короче трёх символов.');return}
 const btn=$(mode==='barcode'?'labelBarcodeSearch':'labelNameSearch');
 searchBusy=true;btn.disabled=true;const original=btn.textContent;btn.textContent='Ищу…';
 $('labelResults').replaceChildren();safeExternalLink(query||barcode);
 try{
  status('Ищу в базе Open Food Facts. Отправляется только название товара или штрихкод, без фотографии и дневника.');
  let items=[];
  if(mode==='barcode'){
   const u=endpoint+'/api/v2/product/'+encodeURIComponent(barcode)+'.json?fields='+encodeURIComponent(fields);
   const payload=await loadJSON(u);
   if(payload.status===1&&payload.product)items=[payload.product]
  }else{
   const u=endpoint+'/api/v2/search?search_terms='+encodeURIComponent(query)+'&fields='+encodeURIComponent(fields)+'&page_size=30';
   const payload=await loadJSON(u);items=Array.isArray(payload.products)?payload.products:[]
  }
  drawResults(items);
 }catch(e){status('Не получилось запросить Open Food Facts ('+(e.name==='AbortError'?'превышено время ожидания':e.message)+'). Можно проверить данные производителя через внешнюю ссылку или ввести их вручную.')}
 finally{searchBusy=false;btn.disabled=false;btn.textContent=original}
}
$('labelBarcodeSearch').onclick=()=>searchProducts('barcode');
$('labelNameSearch').onclick=()=>searchProducts('name');
$('labelUsePackage').onclick=()=>{
 const g=numeric($('foodNetWeight').value);
 if(!g||g<=0){status('Сначала введи или найди вес нетто упаковки в граммах.');return}
 $('foodGrams').value=String(g);$('foodGrams').dispatchEvent(new Event('input',{bubbles:true}));
 status('В поле веса блюда подставлена масса всей упаковки ('+g+' г). Если съел меньше, исправь количество вручную.')
};
$('labelProductName').addEventListener('input',()=>safeExternalLink($('labelProductName').value.trim()));
async function scanBarcode(fileOrData){
 if(!('BarcodeDetector' in window)||!fileOrData)return null;
 try{
  const formats=await BarcodeDetector.getSupportedFormats();
  const wanted=['ean_13','ean_8','upc_a','upc_e','itf','data_matrix'].filter(x=>formats.includes(x));
  if(!wanted.length)return null;
  const detector=new BarcodeDetector({formats:wanted}),results=await detector.detect(fileOrData);
  const label=window.GIDiaryLabelEnhance;
  const datamatrix=results?.find(x=>x.format==='data_matrix');
  if(datamatrix&&label?.onDataMatrix)label.onDataMatrix(String(datamatrix.rawValue||''));
  const code=results?.filter(x=>x.format!=='data_matrix').map(x=>String(x.rawValue||'').replace(/\D/g,'')).find(validBarcode);
  return code||label?.extractFromDataMatrix?.(String(datamatrix?.rawValue||''))||null
 }catch{return null}
}
function loadOCR(){
 if(window.Tesseract)return Promise.resolve(window.Tesseract);
 return new Promise((resolve,reject)=>{
  const s=document.createElement('script');
  s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  s.crossOrigin='anonymous';s.onload=()=>window.Tesseract?resolve(window.Tesseract):reject(Error('Библиотека не загрузилась'));
  s.onerror=()=>reject(Error('Не удалось загрузить распознавание текста'));
  document.head.append(s)
 })
}
function detectLabelName(text){
 const lines=String(text||'').split(/\r?\n/).map(x=>x.trim()).filter(x=>x.length>3&&x.length<85);
 return lines.find(x=>!/^(?:состав|пищевая|энергетическ|масса|вес|белки|жиры|углеводы|protein|fat|energy|100\s*[гg])\b/i.test(x)
 &&(/[А-Яа-яA-Za-z]/.test(x))&&x.replace(/\d/g,'').length>4)||null
}
$('labelReadPhoto').onclick=async()=>{
 if(ocrBusy)return;
 const sourceImage=window.GIDiaryNutrition?.getOriginalPhoto?.()||window.GIDiaryNutrition?.getPhoto?.();
 if(!sourceImage){status('Сначала добавь фотографию этикетки через поле «Фото блюда».');return}
 ocrBusy=true;
 const btn=$('labelReadPhoto');btn.disabled=true;btn.textContent='Читаю…';
 try{
  status('Проверяю штрихкод на фото и распознаю текст этикетки локально на устройстве. Может потребоваться загрузка языковых файлов.');
  const detected=await scanBarcode(sourceImage);
  if(detected)$('labelBarcode').value=detected;
  const T=await loadOCR();const worker=await T.createWorker(['rus','eng']);
  let result;
  try{result=await worker.recognize(sourceImage)}finally{await worker.terminate()}
  const text=result?.data?.text?.trim()||'';
  if(!text&&!detected)throw Error('Текст не распознан. Попробуй более чёткий снимок.');
  latestOcr=text;
  $('labelRecognizedText').textContent=text||'На фото найден только штрихкод.';
  $('labelRecognizedDetails').hidden=false;
  const barcode=detected||barcodeFromText(text);
  if(barcode&&!$('labelBarcode').value)$('labelBarcode').value=barcode;
  const weight=gramsFromText(text,true);
  if(weight)$('foodNetWeight').value=String(weight);
  const name=detectLabelName(text);
  if(name&&!$('labelProductName').value.trim())$('labelProductName').value=name;
  const nutrition=macrosFromLabel(text);
  if(nutrition){
   applySource({source:'label',name:$('labelProductName').value.trim()||$('food').value.trim()||'Продукт с этикетки',netWeightGrams:weight,barcode:barcode||null,macros:nutrition});
   status('С этикетки считаны БЖУ на 100 г'+(weight?' и масса нетто '+weight+' г':'')+'. Проверь цифры по фото. По штрихкоду можно дополнительно найти карточку продукта в интернете.')
  }else{
   status('Текст этикетки считан'+(weight?'; масса нетто '+weight+' г':'')+(barcode?'; штрихкод '+barcode:'')+'. Если БЖУ не распознаны, найди товар в интернете или укажи значения вручную.')
  }
  safeExternalLink($('labelProductName').value.trim()||barcode);
 }catch(e){status('Распознавание этикетки не удалось: '+e.message+'. Можно ввести штрихкод, название и вес вручную.')}
 finally{ocrBusy=false;btn.disabled=false;btn.textContent='Прочитать этикетку с фото'}
};
window.GIDiaryLabel={
 readOCR:loadOCR,
 scanBarcode,
 validBarcode,
 barcodeFromText,
 gramsFromText,
 macrosFromLabel,
 detectLabelName,
 applySource,
 searchProducts,
 getOriginalSource:()=>window.GIDiaryNutrition?.getOriginalPhoto?.()||window.GIDiaryNutrition?.getPhoto?.(),
 onPhotoChanged:()=>{
  // Invalidate a previously selected product when a new photo is chosen.
  if(currentSource){
   currentSource=null;
   $('labelSelected').replaceChildren();$('labelResults').replaceChildren();
   $('labelBarcode').value='';$('labelProductName').value='';$('foodNetWeight').value='';
  }
  $('labelRecognizedText').textContent='';$('labelRecognizedDetails').hidden=true
 },
 getSelectedSource:(name)=>{
  if(!currentSource)return null;
  const current=String(name||'').trim().toLowerCase();
  if(current!==String(currentSource.name||'').trim().toLowerCase())return null;
  return {type:currentSource.source,url:currentSource.url||null,barcode:currentSource.barcode||null,ingredients:currentSource.ingredients||null,netWeightGrams:numeric($('foodNetWeight').value)}
 },
 resetAfterSave:()=>{
  currentSource=null;latestOcr='';
  for(const id of ['labelBarcode','labelProductName','foodNetWeight'])$(id).value='';
  for(const id of ['labelResults','labelSelected'])$(id).replaceChildren();
  $('labelRecognizedText').textContent='';$('labelRecognizedDetails').hidden=true;
  $('labelExternalSearch').hidden=true;window.GIDiaryLabelEnhance?.resetAfterSave?.();status('')
 }
};
})();
