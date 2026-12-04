/* Enhanced local label photo OCR, Russian catalogue discovery and ChZ handoff.
 * No private diary data or images are sent to third-party catalogues.
 */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const api=()=>window.GIDiaryLabel;
let labelFile=null,angle=0,cropPercent=100,photoVersion=0,reading=false;
const fmt=n=>Math.round(Number(n)*10)/10;
const status=s=>{$('labelStatus').textContent=s};
function makeLink(label,url,description){
 const a=document.createElement('a');a.textContent=label;a.href=url;
 a.target='_blank';a.rel='noopener noreferrer';a.className='label-link';
 if(description)a.title=description;
 return a
}
function words(){
 const name=$('labelProductName').value.trim()||$('food').value.trim();
 const barcode=$('labelBarcode').value.replace(/[^\d]/g,'');
 const text=$('labelRecognizedText').value.trim();
 const ingredient=text.match(/(?:^|[\n\r.])\s*(?:состав|ingredients)\s*[:：]\s*([^\n\r]{10,180})/i)?.[1]||'';
 const cleanIngredient=ingredient.replace(/\s+/g,' ').slice(0,100);
 return {name,barcode,text,ingredient:cleanIngredient}
}
function makeCatalogueLinks(){
 const root=$('labelRussianLinks');root.replaceChildren();
 const {name,barcode,ingredient}=words();
 const term=[name,barcode].filter(Boolean).join(' ')||'продукт';
 const yandex=q=>'https://yandex.ru/search/?text='+encodeURIComponent(q);
 const others=[
  ['perek.us','https://perek.us/food/shtrihkod','Российская база КБЖУ; введите штрихкод на сайте'],
  ['Possy','https://possy.ru/barcode-lookup','Российский справочник штрихкодов; не все карточки содержат БЖУ'],
  ['Роскод','https://roskod.ru/','Поиск GTIN; обычно идентификация товара, не БЖУ'],
  ['ВкусВилл',yandex('site:vkusvill.ru/goods/ '+term+' состав белки жиры углеводы'),'Поиск карточек ВкусВилл с составом и пищевой ценностью'],
  ['Яндекс: товар',yandex(term+' состав БЖУ этикетка'),'Поиск состава по названию и штрихкоду'],
  ['Яндекс: ингредиенты',yandex((name?name+' ':'')+(ingredient||'состав ингредиенты')+' производитель'),'Поиск по тексту ингредиентов']
 ];
 for(const [name,url,desc] of others)root.append(makeLink(name,url,desc));
 const vkus='https://prover-sostavv.vkusvill.ru/';
 root.append(makeLink('Анализ состава ВкусВилл',vkus,'Отдельный внешний сервис; передаваемые туда данные обрабатываются его владельцем'));
}
function toYandexComposition(){
 const {name,barcode,ingredient,text}=words();
 const q=[name||'',barcode||'',ingredient?'состав '+ingredient:'',!ingredient&&text?text.replace(/\s+/g,' ').slice(0,90):''].filter(Boolean).join(' ').trim();
 return q?'https://yandex.ru/search/?text='+encodeURIComponent(q+' БЖУ состав производителя'):'';
}
$('labelSearchComposition').onclick=()=>{
 const link=toYandexComposition();
 if(!link){status('Сначала введи название или сфотографируй этикетку, чтобы составить запрос.');return}
 makeCatalogueLinks();
 window.open(link,'_blank','noopener,noreferrer');
 status('Открываю поиск состава по названию и тексту этикетки. Сравни найденную карточку с точным товаром и весом.')
};
['labelProductName','labelBarcode','labelRecognizedText'].forEach(id=>$(id).addEventListener('input',makeCatalogueLinks));
function extractFromDataMatrix(raw){
 const value=String(raw||'').trim();
 // GS1 syntax: application identifier (01) is always followed by 14 GTIN digits.
 const m=value.match(/(?:^|\(01\)|\x1d01)01?(\d{14})(?=21|\x1d|$)/)||
 value.match(/(?:^|[\x1d])(01)(\d{14})(?=21|\x1d|$)/)||
 value.match(/^\(01\)(\d{14})/);
 const n=m?(m[2]||m[1]):null;
 if(!n||!/^\d{14}$/.test(n)||!api()?.validBarcode?.(n))return null;
 const short=n.startsWith('0')?n.slice(1):n;
 return api()?.validBarcode?.(short)?short:n
}
function onDataMatrix(raw){
 const value=String(raw||'');
 if(!value)return;
 $('labelMarkCode').value=value;
 const gtin=extractFromDataMatrix(value);
 if(gtin)$('labelBarcode').value=gtin;
 makeCatalogueLinks();
 status('DataMatrix считан локально'+(gtin?'; найден GTIN '+gtin:'')+'. Подлинность проверь отдельно в официальном «Честном ЗНАКе».')
}
$('labelExtractGTIN').onclick=()=>{
 const code=extractFromDataMatrix($('labelMarkCode').value);
 if(!code){status('Не удалось выделить GTIN. Код маркировки должен содержать идентификатор 01 и 14 цифр. Можно проверить оригинальный DataMatrix в «Честном ЗНАКе».');return}
 $('labelBarcode').value=code;makeCatalogueLinks();
 status('GTIN '+code+' извлечён из DataMatrix. Это не проверка подлинности: для неё открой официальное приложение.')
};
async function loadPicture(file){
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();return image
 }finally{URL.revokeObjectURL(url)}
}
async function prepareImage(file){
 const image=await loadPicture(file);
 const imgW=image.naturalWidth,imgH=image.naturalHeight;
 if(!imgW||!imgH)throw Error('Фото повреждено.');
 // Keep canvas sizes bounded to avoid iPhone Safari running out of memory.
 const maxDim=2000,scale=Math.min(1,maxDim/Math.max(imgW,imgH));
 const w=Math.max(1,Math.round(imgW*scale)),h=Math.max(1,Math.round(imgH*scale));
 const rotated=angle===90||angle===270,canvas=document.createElement('canvas');
 canvas.width=rotated?h:w;canvas.height=rotated?w:h;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 if(!ctx)throw Error('Canvas не поддерживается.');
 ctx.translate(canvas.width/2,canvas.height/2);
 ctx.rotate(angle*Math.PI/180);
 ctx.drawImage(image,-w/2,-h/2,w,h);
 // Crop the center of the image to focus on the label, and upscale for OCR.
 const fraction=Math.max(.5,Math.min(1,cropPercent/100));
 const cw=canvas.width*fraction,ch=canvas.height*fraction;
 const factor=Math.min(2.5,2200/Math.max(cw,ch));
 const output=document.createElement('canvas');
 output.width=Math.max(1,Math.round(cw*factor));output.height=Math.max(1,Math.round(ch*factor));
 const dest=output.getContext('2d',{willReadFrequently:true});
 if(!dest)throw Error('Canvas не поддерживается.');
 dest.drawImage(canvas,(canvas.width-cw)/2,(canvas.height-ch)/2,cw,ch,0,0,output.width,output.height);
 if($('labelContrast').checked){
  const data=dest.getImageData(0,0,output.width,output.height),px=data.data;
  for(let i=0;i<px.length;i+=4){
   const gray=.299*px[i]+.587*px[i+1]+.114*px[i+2];
   const adjusted=Math.max(0,Math.min(255,(gray-128)*1.6+146));
   px[i]=px[i+1]=px[i+2]=adjusted
  }
  dest.putImageData(data,0,0)
 }
 return output
}
async function drawPreview(){
 const stamp=++photoVersion;
 if(!labelFile)return;
 try{
  const canvas=await prepareImage(labelFile);
  if(stamp!==photoVersion)return;
  $('labelPhotoPreview').src=canvas.toDataURL('image/jpeg',.77);
  $('labelPhotoPreview').hidden=false
 }catch(e){if(stamp===photoVersion)status('Не удалось подготовить фото: '+e.message)}
}
$('labelPhoto').onchange=()=>{
 labelFile=$('labelPhoto').files?.[0]||null;
 if(labelFile&&(!labelFile.type.startsWith('image/')||labelFile.size>35*1024*1024)){
  status('Выбери изображение JPG/PNG/HEIC не больше 35 МБ.');
  $('labelPhoto').value='';labelFile=null
 }
 api()?.onPhotoChanged?.();
 if(!labelFile){$('labelPhotoPreview').hidden=true;$('labelPhotoPreview').removeAttribute('src');return}
 drawPreview();
 status('Фото этикетки добавлено. Обрежь и поверни его при необходимости, затем нажми «Распознать текст этикетки».')
};
[0,90,180,270].forEach(value=>{
 $('labelRotate'+value).onclick=()=>{
  angle=value;
  for(const a of [0,90,180,270]){
   const b=$('labelRotate'+a),on=a===angle;
   b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))
  }
  drawPreview()
 }
});
$('labelCrop').oninput=()=>{
 cropPercent=Number($('labelCrop').value);
 $('labelCropValue').textContent=cropPercent+'%';
 drawPreview()
};
$('labelContrast').onchange=drawPreview;
function proposeText(text,barcode){
 const words=String(text||'').trim();
 $('labelRecognizedDetails').hidden=false;
 $('labelRecognizedText').value=words||'Не удалось считать текст.';
 if(barcode&&!$('labelBarcode').value)$('labelBarcode').value=barcode;
 const mass=api()?.gramsFromText?.(words,true);
 if(mass)$('foodNetWeight').value=String(mass);
 const name=api()?.detectLabelName?.(words);
 if(name&&!$('labelProductName').value.trim())$('labelProductName').value=name;
 const nutrition=api()?.macrosFromLabel?.(words);
 makeCatalogueLinks();
 status('Текст считан'+(mass?'; масса нетто '+mass+' г':'')+(barcode?'; штрихкод '+barcode:'')+
  (nutrition?'; обнаружены БЖУ на 100 г. Проверь текст и нажми «Применить БЖУ из текста».':'. Если не все значения считаны, поправь текст вручную или найди товар в российских каталогах.'));
}
$('labelApplyText').onclick=()=>{
 const text=$('labelRecognizedText').value.trim();
 if(!text){status('Текст этикетки пуст.');return}
 const macros=api()?.macrosFromLabel?.(text);
 if(!macros){status('Не могу надёжно выделить все три значения БЖУ на 100 г. Проверь текст или заполни показатели вручную.');return}
 const name=$('labelProductName').value.trim()||$('food').value.trim()||'Продукт с этикетки';
 const mass=api()?.gramsFromText?.(text,true)||Number($('foodNetWeight').value)||null;
 const ingredients=text.match(/(?:состав|ingredients)\s*[:：]\s*([^\n\r]{5,250})/i)?.[1]||'';
 api()?.applySource?.({source:'label',name,netWeightGrams:mass,barcode:$('labelBarcode').value.replace(/\D/g,'')||null,macros,ingredients:ingredients.trim()});
 status('БЖУ из текста применены. Проверь цифры по этикетке. Вес упаковки и съеденная масса учитываются отдельно.')
};
$('labelReadPhoto').onclick=async()=>{
 if(reading)return;
 const fromNutrition=api()?.getOriginalSource?.();
 const source=labelFile||fromNutrition;
 if(!source){status('Сначала сделай фото этикетки в этом разделе.');return}
 reading=true;
 const button=$('labelReadPhoto'),text=button.textContent;
 button.disabled=true;button.textContent='Читаю…';
 try{
  status('Улучшаю снимок и распознаю русский/английский текст на устройстве. При первом запуске языковые данные загружаются из интернета.');
  const raw=labelFile||source;
  const barcode=await api()?.scanBarcode?.(raw);
  const processed=labelFile?await prepareImage(labelFile):raw;
  const T=await api()?.readOCR?.();
  if(!T)throw Error('OCR не загрузился');
  const worker=await T.createWorker(['rus','eng']);
  let result;
  try{
   result=await worker.recognize(processed)
  }finally{await worker.terminate()}
  const recognized=result?.data?.text?.trim()||'';
  if(!recognized&&!barcode)throw Error('Ничего не распознано. Сфотографируй этикетку крупнее или измени обрезку/поворот.');
  proposeText(recognized,barcode||null)
 }catch(e){status('Не удалось прочитать этикетку: '+(e.message||'ошибка')+'. Попробуй кадр крупнее или введи название/штрихкод вручную.')}
 finally{reading=false;button.disabled=false;button.textContent=text}
};
window.GIDiaryLabelEnhance={
 onDataMatrix,extractFromDataMatrix,makeCatalogueLinks,afterOCR:proposeText,
 resetAfterSave:()=>{
  labelFile=null;photoVersion++;angle=0;cropPercent=100;
  $('labelPhoto').value='';$('labelPhotoPreview').hidden=true;$('labelPhotoPreview').removeAttribute('src');
  $('labelRecognizedText').value='';$('labelRecognizedDetails').hidden=true;$('labelMarkCode').value='';
  $('labelCrop').value='100';$('labelCropValue').textContent='100%';
  for(const a of [0,90,180,270]){
   const btn=$('labelRotate'+a),on=a===0;btn.classList.toggle('active',on);btn.setAttribute('aria-pressed',String(on))
  }
  makeCatalogueLinks()
 }
};
makeCatalogueLinks();
})();
