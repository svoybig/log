/* GI Diary — optional nutrition and local food photo classification */
(function(){
'use strict';
const foods={
'Куриная грудка':{p:31,f:3.6,c:0,aliases:['курица','куриная грудка','куриное филе']},
'Яйцо варёное':{p:12.6,f:10.6,c:1.1,aliases:['яйцо','яйца']},
'Омлет':{p:11,f:12,c:3,aliases:['омлет']},
'Рис варёный':{p:2.7,f:.3,c:28,aliases:['рис','рис вареный','рис варёный']},
'Гречка варёная':{p:3.4,f:.6,c:20,aliases:['гречка','гречневая каша']},
'Овсяная каша':{p:2.5,f:1.5,c:12,aliases:['овсянка','овсяная каша']},
'Макароны варёные':{p:5.8,f:.9,c:30.9,aliases:['макароны','паста','спагетти']},
'Картофель варёный':{p:2,f:.1,c:20,aliases:['картофель','картошка']},
'Творог 5%':{p:17,f:5,c:1.8,aliases:['творог']},
'Молоко 2,5%':{p:3,f:2.5,c:4.7,aliases:['молоко']},
'Кефир 2,5%':{p:3,f:2.5,c:4,aliases:['кефир']},
'Йогурт натуральный':{p:3.5,f:3.3,c:4.7,aliases:['йогурт']},
'Банан':{p:1.1,f:.3,c:23,aliases:['банан','бананы']},
'Яблоко':{p:.3,f:.2,c:14,aliases:['яблоко','яблоки']},
'Хлеб пшеничный':{p:8,f:3.2,c:49,aliases:['хлеб','белый хлеб']},
'Сыр твёрдый':{p:25,f:30,c:1.5,aliases:['сыр']},
'Говядина отварная':{p:26,f:10,c:0,aliases:['говядина']},
'Свинина':{p:25,f:19,c:0,aliases:['свинина']},
'Лосось':{p:22,f:12,c:0,aliases:['лосось','семга','сёмга','рыба']},
'Огурец':{p:.7,f:.1,c:3.6,aliases:['огурец','огурцы']},
'Помидор':{p:.9,f:.2,c:3.9,aliases:['помидор','томат']},
'Авокадо':{p:2,f:14.7,c:8.5,aliases:['авокадо']},
'Салат овощной':{p:1.5,f:4,c:5.5,aliases:['салат','салат овощной']},
'Пицца':{p:11,f:10,c:29,aliases:['пицца']},
'Бургер':{p:12,f:12,c:25,aliases:['бургер','гамбургер']},
'Суши':{p:6,f:2,c:25,aliases:['суши','роллы']},
'Картофель фри':{p:3.4,f:15,c:41,aliases:['картошка фри','картофель фри']},
'Блины':{p:6,f:7,c:29,aliases:['блины','блинчики','панкейки']},
'Стейк':{p:26,f:15,c:0,aliases:['стейк']},
'Куриные крылья':{p:24,f:17,c:2,aliases:['крылья','куриные крылья']},
'Мороженое':{p:3.5,f:11,c:24,aliases:['мороженое']},
'Лазанья':{p:12,f:12,c:18,aliases:['лазанья']},
'Чизкейк':{p:6,f:20,c:27,aliases:['чизкейк']},
'Рамен':{p:6,f:5,c:12,aliases:['рамен']},
'Суп':{p:3,f:3,c:5,aliases:['суп']},
'Борщ':{p:2,f:3,c:6,aliases:['борщ']},
'Плов':{p:6,f:8,c:24,aliases:['плов']},
'Жареный рис':{p:4,f:6,c:27,aliases:['жареный рис']},
'Спагетти болоньезе':{p:8,f:8,c:21,aliases:['спагетти болоньезе']},
'Паста карбонара':{p:10,f:15,c:22,aliases:['карбонара','паста карбонара']},
'Оливье':{p:5,f:13,c:8,aliases:['оливье']},
'Шоколадный торт':{p:5,f:16,c:45,aliases:['торт','шоколадный торт']},
'Рыба жареная':{p:21,f:9,c:5,aliases:['рыба жареная']},
'Сэндвич':{p:12,f:8,c:25,aliases:['сэндвич','бутерброд']}
};
const photoToFood={
'omelette':'Омлет','pizza':'Пицца','hamburger':'Бургер','cheeseburger':'Бургер',
'greek_salad':'Салат овощной','caesar_salad':'Салат овощной','sushi':'Суши','sashimi':'Лосось',
'grilled_salmon':'Лосось','fish_and_chips':'Рыба жареная','french_fries':'Картофель фри',
'pancakes':'Блины','waffles':'Блины','steak':'Стейк','filet_mignon':'Стейк',
'chicken_wings':'Куриные крылья','fried_rice':'Жареный рис','ice_cream':'Мороженое',
'lasagna':'Лазанья','cheesecake':'Чизкейк','ramen':'Рамен','chocolate_cake':'Шоколадный торт',
'spaghetti_bolognese':'Спагетти болоньезе','spaghetti_carbonara':'Паста карбонара',
'club_sandwich':'Сэндвич','grilled_cheese_sandwich':'Сэндвич','apple_pie':'Шоколадный торт'
};
delete photoToFood.apple_pie; // different dish: do not infer macros from unrelated food
const $=id=>document.getElementById(id);
let pickedPhoto='',originalPhotoFile=null,pickedPhotoLabel='',pickedPhotoConfidence=null,model=null;
let chosenNutritionKcal100=null;
const num=id=>{const raw=$(id).value.trim();if(raw==='')return null;const n=Number(raw);return Number.isFinite(n)&&n>=0?n:null};
const fmt=n=>Math.round(n*10)/10;
const kcal=(p,f,c)=>4*p+9*f+4*c;
let selectedAmount=200;
function volumePills(){
  const target=$('drinkVolumes');if(!target)return;
  target.replaceChildren();
  popularOrder('volumes',[100,200,300,400,500]).forEach(ml=>{
    const b=document.createElement('button');b.type='button';b.textContent=ml;b.className='pill'+(selectedAmount===ml?' active':'');
    b.setAttribute('aria-pressed',String(selectedAmount===ml));
    b.onclick=()=>{$('drinkMl').value=String(ml);selectedAmount=ml;volumePills()};
    target.append(b)
  })
}
$('drinkMl').value='200';
$('drinkMl').addEventListener('input',()=>{selectedAmount=[100,200,300,400,500].includes(num('drinkMl'))?num('drinkMl'):null;volumePills()});
volumePills();
$('addDrink').onclick=()=>{
 const ml=num('drinkMl');if(!ml||ml<=0)return;
 addItem('drinks',{name:selectedDrink,ml,time:now()});
 // Keep the selected volume for fast repeated entries.
 $('drinkMl').value=String(ml);
};
function setStatus(message){$('foodStatus').textContent=message}
function matchFood(name){
 const q=String(name||'').trim().toLowerCase();
 if(!q)return null;
 if(foods[name])return name;
 const exact=Object.keys(foods).find(n=>n.toLowerCase()===q||foods[n].aliases?.includes(q));
 return exact||null;
}
function fillFood(name,why=''){
 const match=matchFood(name);if(!match)return false;
 lastAutoName=match;chosenNutritionKcal100=null;
 const v=foods[match];$('food').value=match;
 $('foodProtein').value=v.p;$('foodFat').value=v.f;$('foodCarbs').value=v.c;
 updatePreview();if(why)setStatus(why+' Для блюда подставлены примерные БЖУ на 100 г — проверь состав.');
 return true;
}
const defaultQuickFoods=['Куриная грудка','Яйцо варёное','Рис варёный','Гречка варёная','Творог 5%','Банан','Пицца','Лосось'];
let showAllFoods=false;
function recordedFoods(){
 const names=[],seen=new Set(),recent=new Map();
 const normalize=x=>String(x||'').trim().toLocaleLowerCase('ru');
 for(const date of Object.keys(db).sort().reverse()){
  const items=Array.isArray(db[date]?.food)?db[date].food:[];
  for(const entry of items){
   const label=String(entry?.name||'').trim();
   if(!label||(!matchFood(label)&&!(entry.per100&&Number.isFinite(Number(entry.per100.p))&&Number.isFinite(Number(entry.per100.f))&&Number.isFinite(Number(entry.per100.c)))))continue;
   if(!seen.has(normalize(label))){seen.add(normalize(label));names.push(label)}
   if(entry.per100&&!recent.has(normalize(label)))recent.set(normalize(label),entry.per100);
  }
 }
 return {names,recent}
}
function selectQuickFood(name,recent){
 if(fillFood(name,'Справочник:'))return;
 const macros=recent.get(String(name).trim().toLocaleLowerCase('ru'));
 if(!macros)return;
 $('food').value=name;$('foodProtein').value=macros.p;
 $('foodFat').value=macros.f;$('foodCarbs').value=macros.c;
 lastAutoName=name;updatePreview();
 setStatus('Значения БЖУ взяты из твоей предыдущей записи. Проверь их перед сохранением.');
}
function suggestions(){
 const root=$('foodSuggestions');root.replaceChildren();
 const {names,recent}=recordedFoods();
 const unique=[...new Set([...defaultQuickFoods,...names,...Object.keys(foods)])];
 const options=popularOrder('foods',unique);
 const visible=showAllFoods?options:options.slice(0,8);
 for(const label of visible){
  const b=document.createElement('button');b.type='button';b.className='pill';
  b.textContent=label;b.onclick=()=>selectQuickFood(label,recent);
  root.append(b)
 }
 if(options.length>8){
  const toggle=document.createElement('button');toggle.type='button';toggle.className='pill';
  toggle.textContent=showAllFoods?'Свернуть':'Все продукты ('+options.length+')';
  toggle.setAttribute('aria-expanded',String(showAllFoods));
  toggle.onclick=()=>{showAllFoods=!showAllFoods;suggestions()};
  root.append(toggle)
 }
}
suggestions();
let lastAutoName='';
$('food').addEventListener('change',()=>{
 const name=$('food').value.trim(),match=matchFood(name);
 if(match){fillFood(match,'Справочник:')}
 else if(name!==lastAutoName){
  if(lastAutoName){$('foodProtein').value=$('foodFat').value=$('foodCarbs').value='';lastAutoName=''}
  setStatus('Если блюда нет в справочнике, укажи белки, жиры и углеводы на 100 г вручную.')
 }
 updatePreview()
});
for(const id of ['foodGrams','foodProtein','foodFat','foodCarbs'])$(id).addEventListener('input',()=>{
 if(id!=='foodGrams')chosenNutritionKcal100=null;
 updatePreview()
});
function macros(){
 const g=num('foodGrams'),p=num('foodProtein'),f=num('foodFat'),c=num('foodCarbs');
 if(!g||p===null||f===null||c===null)return null;
 return {p:fmt(p*g/100),f:fmt(f*g/100),c:fmt(c*g/100),kcal:Math.round((chosenNutritionKcal100??kcal(p,f,c))*g/100)}
}
function updatePreview(){
 const m=macros();
 $('foodMacroPreview').textContent=m?('На порцию: '+m.kcal+' ккал · Б '+m.p+' г · Ж '+m.f+' г · У '+m.c+' г'):'Укажи вес порции и БЖУ на 100 г для расчёта.';
}
updatePreview();
async function toThumbnail(file){
 if(!file?.type.startsWith('image/'))throw Error('Это не фото');
 if(file.size>35*1024*1024)throw Error('Фото слишком большое');
 const temp=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=temp;await image.decode();
  const max=440,scale=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
  canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/jpeg',.58)
 }finally{URL.revokeObjectURL(temp)}
}
$('foodPhoto').onchange=async e=>{
 const file=e.target.files?.[0];if(!file)return;
 try{
  originalPhotoFile=file;pickedPhoto=await toThumbnail(file);pickedPhotoLabel='';pickedPhotoConfidence=null;
  window.GIDiaryLabel?.onPhotoChanged?.();
  $('foodPhotoPreview').src=pickedPhoto;$('foodPhotoPreview').hidden=false;
  $('photoRemove').hidden=false;
  setStatus('Фото добавлено локально. Можно распознать блюдо на устройстве или заполнить БЖУ вручную.');
 }catch(err){pickedPhoto='';originalPhotoFile=null;$('foodPhotoPreview').hidden=true;setStatus('Не удалось открыть фото: '+err.message)}
};
$('photoRemove').onclick=()=>{
 pickedPhoto='';originalPhotoFile=null;pickedPhotoLabel='';pickedPhotoConfidence=null;$('foodPhoto').value='';
 $('foodPhotoPreview').removeAttribute('src');$('foodPhotoPreview').hidden=true;$('photoRemove').hidden=true;
 setStatus('Фото удалено из формы.')
};
$('photoAnalyse').onclick=async()=>{
 if(!pickedPhoto){setStatus('Сначала сделай фото или выбери его из галереи.');return}
 const btn=$('photoAnalyse');btn.disabled=true;btn.textContent='Распознаю…';
 try{
  setStatus('Загружаю модель распознавания (около 60 МБ при первом запуске). Нужен интернет. Фото анализируется на устройстве.');
  if(!model){
   const {pipeline}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/+esm');
   model=await pipeline('image-classification','onnx-community/swin-finetuned-food101-ONNX',{dtype:'q4',device:'wasm'});
  }
  setStatus('Анализирую изображение на устройстве…');
  const results=await model(pickedPhoto,{top_k:3});
  const top=results?.[0];
  if(!top)throw Error('Модель не вернула результат');
  pickedPhotoLabel=top.label;
  pickedPhotoConfidence=fmt(top.score*100);
  const code=top.label.toLowerCase().replace(/[\s-]+/g,'_');
  const recognized=photoToFood[code];
  if(recognized){fillFood(recognized,'Распознано по фото: '+top.label+' ('+pickedPhotoConfidence+'%).');}
  else{
   $('food').value=top.label.replace(/_/g,' ');
   setStatus('Предположительно: '+top.label.replace(/_/g,' ')+' ('+pickedPhotoConfidence+'%). Для этого блюда нет значения БЖУ в справочнике: впиши вручную.');
  }
  updatePreview();
 }catch(err){
  setStatus('Распознавание не удалось ('+(err?.message||'ошибка загрузки модели')+'). Фото сохранено в форме: можно заполнить данные вручную.')
 }finally{btn.disabled=false;btn.textContent='Распознать по фото'}
};
function renderNutrition(){
 suggestions();volumePills();
 const list=$('foodList'),entries=Array.isArray(day().food)?day().food:[];
 list.replaceChildren();
 for(let i=0;i<entries.length;i++){
  const item=entries[i],line=document.createElement('div');line.className='item';
  const content=document.createElement('div');content.style.flex='1';content.style.minWidth='0';
  if(item.photo&&String(item.photo).startsWith('data:image/')){
   const img=document.createElement('img');img.src=item.photo;img.alt='Фото блюда';
   img.loading='lazy';img.style='width:82px;height:68px;object-fit:cover;border-radius:9px;float:left;margin-right:10px';
   content.append(img)
  }
  const name=document.createElement('div');name.textContent=(item.time||'')+' · '+(item.name||'Без названия')+(item.grams?' · '+item.grams+' г':'');content.append(name);
  if(item.macros){
   const m=item.macros,detail=document.createElement('div');detail.className='small';
   detail.textContent=m.kcal+' ккал · Б '+m.p+' · Ж '+m.f+' · У '+m.c+' г';
   content.append(detail)
  }else if(item.grams){
   const blank=document.createElement('div');blank.className='small';blank.textContent='БЖУ не рассчитаны';content.append(blank)
  }
  if(item.note){const n=document.createElement('div');n.className='small';n.textContent=item.note;content.append(n)}
  const del=document.createElement('button');del.className='danger';del.textContent='×';del.title='Удалить';
  del.onclick=()=>{day().food.splice(i,1);persist()};
  line.append(content,del);list.append(line)
 }
 const computed=entries.filter(x=>x.macros&&Number.isFinite(Number(x.macros.kcal)));
 const total=computed.reduce((sum,x)=>({
  p:sum.p+Number(x.macros.p||0),f:sum.f+Number(x.macros.f||0),
  c:sum.c+Number(x.macros.c||0),kcal:sum.kcal+Number(x.macros.kcal||0)
 }),{p:0,f:0,c:0,kcal:0});
 $('foodDayMacros').textContent=entries.length
  ? 'За день: '+Math.round(total.kcal)+' ккал · Б '+fmt(total.p)+' г · Ж '+fmt(total.f)+' г · У '+fmt(total.c)+' г. Учтено '+computed.length+' из '+entries.length+' блюд.'
  : 'За день: пока нет записей.';
 const withMacros=Object.keys(db).filter(k=>/^\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse().slice(0,14);
 const report=withMacros.map(k=>{
  const meals=Array.isArray(db[k]?.food)?db[k].food.filter(x=>x.macros):[];
  if(!meals.length)return '';
  return k+': '+meals.map(x=>x.name+' ('+x.grams+' г, '+x.macros.kcal+' ккал, Б '+x.macros.p+', Ж '+x.macros.f+', У '+x.macros.c+')').join('; ')
 }).filter(Boolean).join('\n');
 if(report)$('summary').value+='\n\nБЖУ (приблизительная оценка):\n'+report
}
const originalRender=render;
render=function(){originalRender();renderNutrition()};
$('addFood').onclick=()=>{
 const name=$('food').value.trim(),g=num('foodGrams');
 if(!name){setStatus('Укажи блюдо.');return}
 if(!g||g<=0){setStatus('Укажи вес порции в граммах.');return}
 const p=num('foodProtein'),f=num('foodFat'),c=num('foodCarbs'),m=macros();
 if((p===null||f===null||c===null)||!m){setStatus('Заполни БЖУ на 100 г или выбери продукт из справочника.');return}
 addItem('food',{
  name,grams:g,time:$('foodTime').value||now(),note:$('foodNote').value.trim(),
  macros:m,per100:{p,f,c,kcal:chosenNutritionKcal100},photo:pickedPhoto||null,
  source:window.GIDiaryLabel?.getSelectedSource?.(name)||null,
  recognition:pickedPhotoLabel?{label:pickedPhotoLabel,confidence:pickedPhotoConfidence}:null
 });
 for(const id of ['food','foodGrams','foodTime','foodNote','foodProtein','foodFat','foodCarbs'])$(id).value='';
 pickedPhoto='';originalPhotoFile=null;pickedPhotoLabel='';pickedPhotoConfidence=null;lastAutoName='';chosenNutritionKcal100=null;
 window.GIDiaryLabel?.resetAfterSave?.();
 $('foodPhoto').value='';$('foodPhotoPreview').hidden=true;
 $('foodPhotoPreview').removeAttribute('src');$('photoRemove').hidden=true;
 setStatus('Еда и БЖУ сохранены.');updatePreview()
};
window.GIDiaryNutrition={
 getPhoto:()=>pickedPhoto,
 getOriginalPhoto:()=>originalPhotoFile||pickedPhoto,
 applyProduct:({name,per100})=>{
  if(!name||!per100)return false;
  const vals=[per100.p,per100.f,per100.c];
  if(vals.some(x=>x===null||x===undefined||!Number.isFinite(Number(x))||Number(x)<0||Number(x)>100))return false;
  $('food').value=name;
  $('foodProtein').value=String(per100.p);
  $('foodFat').value=String(per100.f);
  $('foodCarbs').value=String(per100.c);
  const energy=Number(per100.kcal);
  chosenNutritionKcal100=per100.kcal!==null&&per100.kcal!==undefined&&Number.isFinite(energy)&&energy>=0?energy:null;
  lastAutoName=name;
  updatePreview();
  return true
 }
};
renderNutrition();
})();
