'use strict';
const $=s=>document.querySelector(s), dialog=$('dialog'), key='orders-demo-1';
const clients=['АгроЛуг','Поле-Север','Зелёный мыс','Урожай плюс','Новый колос'];
const prices=['Оптовый','Дилерский'], mail=[0,1,1,1,-1], base=[0,1,-1,0,-1];
const goods=['Диск бороны','Лемех плуга','Лапа культиватора','Втулка','Ступица'];
const tariffs=[[2400,1900,850,420,0],[2100,1650,740,360,0]];
const stages=['Получена','На проверке','Сохранена без проведения','Накладная отправлена','Подтверждена клиентом','Реализация проведена','На сборке','Готова к погрузке','В пути','Доставлена','Отказ клиента','Нет товара'];
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const rub=n=>n.toLocaleString('ru-RU')+' ₽', date=t=>t?new Date(t).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Yekaterinburg'}):'Время уточняется';
const now=()=>new Date().toISOString(), fresh=()=>({version:1,next:1,items:[],bind:[...base],stock:[6,0,45,90,3]});
let calendar=null;
let db=fresh(), selected='', warehouse=false,filter='',timer;
const current=()=>db.items.find(o=>o.id===selected), last=o=>o.bills.at(-1), shipped=o=>o.s>=5&&o.s<=9;
const available=i=>db.stock[i]-db.items.filter(shipped).reduce((n,o)=>n+last(o).lines[i].n,0);
function calculate(o){
 return o.q.map((q,i)=>({q,a:available(i),n:Math.min(q,available(i)),p:tariffs[o.price]?.[i]||0}));
}
const total=lines=>lines.reduce((n,r)=>n+r.p*r.n,0);
const btn=(a,label,c='')=>`<button type="button" class="${c}" data-a="${a}">${label}</button>`;
const option=(v,label,sel)=>`<option value="${v}" ${v===sel?'selected':''}>${label}</option>`;
const select=(id,list,v)=>`<select id="${id}">${list.map((x,i)=>option(i,x,v)).join('')}</select>`;
function toast(t){clearTimeout(timer);$('#toast').textContent=t;timer=setTimeout(()=>$('#toast').textContent='',4000)}
function modal(t,html){$('#toast').textContent='';$('#title').textContent=t;$('#body').innerHTML=html;if(!dialog.open)dialog.showModal();dialog.appendChild($('#toast'))}
function save(msg){
 try{localStorage.setItem(key,JSON.stringify(db))}
 catch{alert('Не удалось сохранить данные. Скачайте копию перед закрытием страницы.');}
 dialog.close();render();if(msg)toast(msg)
}
function log(o,msg){o.events.unshift(date(now())+' · '+msg)}
function review(o){return o.s<2||o.s===4||!!o.issue}
function late(o){return shipped(o)&&o.s<7&&o.due&&Date.parse(o.due)<Date.now()}
function flag(o){
 if(late(o))return 'Сборка просрочена';
 if(o.issue)return o.issue;
 if(o.s===10)return '';
 if(last(o)?.lines.some(r=>r.q>r.n))return 'Нехватка товара';
 return '';
}
function render(){
 const list=db.items.filter(o=>!warehouse||shipped(o));
 const rows=list.filter(o=>!filter||(filter==='mine'?review(o):o.s===+filter));
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',warehouse===(b.dataset.a==='out')));
 let o=rows.find(x=>x.id===selected);
 const heading=warehouse?'Сборка и погрузки':'Входящие заявки';
 const empty=!list.length;
 $('#screen').innerHTML=`<div class="line heading"><h1>${heading} <small>${list.length}</small></h1>
 ${!empty&&!warehouse?btn('new','＋ Новая заявка','primary'):''}</div>`+
 (empty?`<section class="empty"><div><h2>${warehouse?'Пока нет заказов на сборку':'Примите первую заявку'}</h2>
 <p>${warehouse?'Здесь появятся заказы после подтверждения накладной и проведения реализации.':'Откройте тестовое письмо, проверьте товары и проследите путь заказа до доставки.'}</p>
 ${warehouse?btn('in','К заявкам','primary'):btn('new','＋ Принять тестовое письмо','primary')}</div>${$('#art').innerHTML}</section>`:
 `<div class="layout ${o?'opened':''}"><aside>
 <select aria-label="Фильтр по статусу" id="filter">${option('','Все статусы',filter)}${warehouse?'':option('mine','Нужна моя проверка',filter)}${stages.map((s,i)=>!warehouse||i>=5&&i<=9?option(String(i),s,filter):'').join('')}</select>
 ${rows.map(x=>`<button data-a="open" data-id="${esc(x.id)}" class="row ${x===o?'chosen':''}">
 <span class="line"><strong>${clients[x.c]}</strong><small>Открыть ›</small></span>
 <small>Почта · ${date(x.created)}</small><span class="status">${stages[x.s]}</span>
 ${flag(x)?`<span class="warn">${esc(flag(x))}</span>`:''}
 ${shipped(x)?'<small>Сборка · '+date(x.due)+'</small>':''}</button>`).join('')||'<p>Нет заявок с таким статусом.</p>'}
 </aside><article>${o?card(o):'<h2>Выберите заявку слева</h2><p>Здесь появятся письмо, товары и история согласования.</p>'}</article></div>`);
}
function table(lines){
 return `<div class="goods"><div class="tr labels"><span>Товар, шт.</span><span>Запрос</span><span>В наличии</span><span>Предложено</span><span>Цена</span><span>Сумма</span></div>
 ${lines.map((r,i)=>!r.q?'':`<div class="tr"><strong>${goods[i]}${r.q>r.n?`<small class="warn">${r.n?'Не хватает '+(r.q-r.n)+' шт.':'Нет в наличии'}</small>`:''}</strong>
 ${[r.q,r.a,r.n,r.p?rub(r.p):'—',rub(r.n*r.p)].map((v,j)=>`<span><small>${['Запрос','В наличии','Предложено','Цена','Сумма'][j]}</small>${v}</span>`).join('')}</div>`).join('')}
 <div class="sum">Итого &nbsp; ${rub(total(lines))}</div></div>`
}
function schedule(o){return `Сборка до ${date(o.due)}\nРейс — ${o.trip||'не назначен'}\nВыезд — ${date(o.depart)}\nДоставка — ${date(o.delivery)}${o.fact?'\nФактический выезд — '+date(o.fact):''}`}
function card(o){
 const s=o.s,b=last(o),draft=s<2,lines=draft?calculate(o):b?.lines||calculate(o);
 let buttons='';
 if(s===0)buttons=btn('check','Начать проверку','primary');
 if(s===1)buttons=btn('record',o.doc?'Обновить в 1С':'Записать в 1С','primary')+btn('error','Проверить ошибку записи');
 if(s===2)buttons=btn('preview','Разрешить отправку','primary');
 if(s===3)buttons=btn('yes','Подтвердить накладную','primary')+btn('change','Клиент просит правки')+btn('silence','Нет ответа')+(available(0)===6&&o.q[0]?btn('stock','Имитировать остаток 5 дисков'):'');
 if(s===4)buttons=btn('post','Провести в 1С','primary')+btn('yes','Повторить подтверждение')+(available(0)===6&&o.q[0]?btn('stock','Имитировать остаток 5 дисков'):'');
 if(s<5||s===11)buttons+=btn('edit','Исправить')+btn('dispute','Передать спор владельцу')+btn('refuse','Отметить отказ');
 if(shipped(o)){
 if(s<9)buttons=btn('next',['На сборке','Готово к погрузке','Выехала','Доставлено'][s-5],'primary');
 if(s<8)buttons+=btn('delivery','Назначить доставку');
 if(s<7)buttons+=btn('due','Назначить срок');
 buttons+=btn('msg','Подготовить сообщение клиенту');
 }
 return `${btn('back','‹ К списку','back')}<div class="line"><h2>${clients[o.c]}</h2><span class="status">${stages[s]}</span></div>
 <p>Почта · ${esc(o.id)} · ${date(o.created)} ${o.doc?' · Реализация № '+o.doc:''}</p>
 <div class="letter">${esc(o.text)}${o.note&&!o.text.endsWith(o.note)?'\nПравки — '+esc(o.note):''}</div>
 ${flag(o)?'<p class="warn">'+esc(flag(o))+(late(o)?' — напомните сборщику подготовить заказ.':'')+'</p>':''}
 <div class="line sub"><h3>Состав заявки</h3><span>Прайс · ${prices[o.price]||'Уточнить'}</span></div>
 ${table(lines)}
 ${shipped(o)?'<p class="letter">'+(s===9?'Товар доставлен':'Товар закреплён за клиентом')+'\n'+esc(schedule(o))+'</p><p id="workdays">'+deliveryDays(o)+'</p>':''}
 ${s===3?'<h3>Ответ клиента · имитация</h3>':''}
 ${s===11?'<p>Всё отсутствует. Реализация не проведена.</p>'+btn('msg','Подготовить сообщение клиенту'):''}
 ${(s===3||s===4)&&o.q[0]&&available(0)!==lines[0].a?'<p class="warn">На складе сейчас '+available(0)+' дисков. При подтверждении сверим остаток.</p>':''}<div class="actions">${buttons}</div>
 ${o.bills.length?'<h3>Накладные и ответы</h3>'+o.bills.map((v,i)=>`<div class="line version"><span>Версия ${i+1} · ${esc(v.reply)} · ${rub(total(v.lines))}</span>${btn('bill'+i,'Открыть накладную')}</div>`).reverse().join(''):''}
 <h3>История</h3>${o.events.map(e=>'<p class="event">'+esc(e)+'</p>').join('')}
 ${!shipped(o)?btn('delete','Удалить заявку','danger'):''}`
}
function editor(o){
 modal(o?'Проверка заявки':'Тестовое письмо',`<form id="editor">
 ${!o?`<label>Номер письма для проверки дублей<input id="id" required maxlength="40" pattern="[A-Za-zА-Яа-я0-9_]+" value="M${Date.now().toString().slice(-8)}"></label>`:''}
 <label>Клиент${select('client',clients,o?.c||0)}</label>
 <div id="match"></div>
 <h3>Запрошено, шт.</h3>${goods.map((g,i)=>`<label class="qty">${g}<input id="q${i}" type="number" min="0" max="99999" required value="${o?.q[i]??(i?0:10)}"></label>`).join('')}
 <label>Пожелания и правки<input id="note" maxlength="250" value="${esc(o?.note)}"></label>
 <button class="primary">${o?'Сохранить правки':'Принять письмо'}</button></form>`);
 function match(){
 const i=+$('#client').value, a=db.bind[i],m=mail[i];
 $('#match').innerHTML=`<p>1С — ${prices[a]||'нет привязки'} · Письмо — ${prices[m]||'нет прайса'}</p>`+
 (o?`<label>Решение владельца<select id="price">${option(-1,'По справочникам',-1)}${prices.map((p,j)=>option(j,p,o.c===i&&o.manual?o.price:-1)).join('')}</select></label>`:'')
 }
 match();$('#client').onchange=match;
 $('#editor').onsubmit=e=>{
 e.preventDefault();
 const c=+$('#client').value,q=goods.map((_,i)=>+$('#q'+i).value),note=$('#note').value,id=o?.id||$('#id').value;
 if(!q.some(Boolean))return toast('Укажите хотя бы один товар');
 const dup=db.items.find(x=>x.id===id);
 selected=id;filter='';warehouse=false;
 if(!o&&dup){dialog.close();render();return toast('Письмо уже принято. Открыта существующая заявка')}
 const x=o||{id,created:now(),events:[],bills:[],doc:0,text:'Прошу поставить '+q.map((n,i)=>n?goods[i]+' — '+n+' шт.':'').filter(Boolean).join(', ')+(note?' '+note:'')};
 if(o)invalidate(x);
 const manual=!!o&&+$('#price').value>=0;
 Object.assign(x,{q,c,note,manual,price:manual?+$('#price').value:db.bind[c],issue:'',s:o?1:0});
 if(!o)db.items.unshift(x);
 log(x,o?'Владелец обновил заявку. '+note:'Получено тестовое письмо');
 save();
 }
}
function invalidate(o){
 if(last(o)&&!last(o).reply.endsWith('недействительна'))last(o).reply+=' · недействительна';
 o.s=1
}
function hold(o,issue){
 filter='';o.issue=issue;o.s=1;log(o,issue);save(issue)
}
function record(o){
 if(o.issue.startsWith('Спор')||o.issue.startsWith('Клиент просит'))return toast('Сначала нажмите «Исправить» и проверьте заявку');
 if(!o.manual){
 if(db.bind[o.c]<0&&mail[o.c]>=0){db.bind[o.c]=mail[o.c];log(o,'Привязка восстановлена по тестовому письму')}
 o.price=db.bind[o.c];
 if(o.price<0||o.price!==mail[o.c])return hold(o,'Нужны уточнения. Выберите прайс через «Исправить»');
 }
 const lines=calculate(o);
 if(lines.some(r=>r.q&&!r.p))return hold(o,'Нет цены на ступицу. Исправьте состав заявки');
 o.issue='';
 filter='';if(!total(lines)){o.s=11;log(o,'Нет доступных позиций. Пустая накладная не создана');return save()}
 o.doc ||= db.next++;
 o.bills.push({lines,reply:'Ожидает отправки',client:o.c,price:o.price});
 o.s=2;log(o,'Реализация № '+o.doc+' сохранена без проведения. Накладная v'+o.bills.length);save()
}
function invoice(o,i,send){
 const v=o.bills[i];
 modal('Накладная № '+o.doc+' · v'+(i+1),`<p>Получатель — ${clients[v.client]} · Прайс «${prices[v.price]}»</p>`+
 (send?'<p class="letter">'+esc(message(o))+'</p><h3>Вложение</h3>':'')+table(v.lines)+(send?btn('send','Разрешить отправку в демо','primary'):''))
}
function message(o){
 const lines=o.s===11?calculate(o):last(o).lines;
 return (o.s===11?'Заявку получили. Товаров нет в наличии.':o.s===2?'Заявку получили. Подтвердите накладную v'+o.bills.length+' на '+rub(total(lines))+'.':'Заказ № '+o.doc+' · '+stages[o.s])+ '\n'+
 lines.map((r,i)=>r.q&&r.n<r.q?goods[i]+': не хватает '+(r.q-r.n)+' шт.':'').filter(Boolean).join('\n')+'\n'+schedule(o).split('\n').slice(2).join('\n')
}
function plan(o,due){
 const fields=due?[['due','Срок сборки']]:[['trip','Рейс'],['depart','Выезд'],['delivery','Доставка']];
 modal(due?'Срок сборки':'План доставки',`<form id="plan"><p>Екатеринбург · UTC+5</p>${fields.map(([k,t])=>`<label>${t}<input required maxlength="80" id="${k}" type="${k==='trip'?'text':'datetime-local'}" value="${esc(k==='trip'?o[k]:o[k]?.slice(0,16))}"></label>`).join('')}<button class="primary">Сохранить</button></form>`);
 $('#plan').onsubmit=e=>{
 e.preventDefault();
 if(!due&&$('#depart').value>$('#delivery').value)return toast('Доставка должна быть после выезда');
 fields.forEach(([k])=>o[k]=$('#'+k).value+(k==='trip'?'':':00+05:00'));log(o,due?'Назначен срок сборки':'Назначена доставка');save()
 }
}
function action(a,id){
 const o=current();
 switch(a){
 case 'close':return dialog.close();
 case 'in':case 'out':warehouse=a==='out';filter=selected='';return render();
 case 'open':case 'back':selected=id||'';render();return window.scrollTo(0,0);
 case 'new':return editor();
 case 'backup':return backup();

 case 'upload':return $('#file').click();
 case 'restore':db=pending;pending=null;selected=filter='';warehouse=false;return save('Копия загружена');
 case 'edit':return editor(o);
 case 'check':o.s=1;break;
 case 'record':return record(o);
 case 'error':return hold(o,'Ошибка записи. Повторите запись после проверки');
 case 'preview':return invoice(o,o.bills.length-1,true);
 case 'send':o.s=3;last(o).reply='Ожидает ответа';break;
 case 'dispute':invalidate(o);return hold(o,'Спор о цене. Требуется решение владельца');
 case 'change':invalidate(o);return hold(o,'Клиент просит правки. Исправьте заявку');
 case 'silence':last(o).reply='Нет ответа';log(o,'Нет ответа. Ожидаем подтверждения');return save();
 case 'refuse':o.s=10;o.issue='';if(last(o))last(o).reply='Отказ клиента';break;
 case 'stock':
 if(available(0)<=5)return toast('Остаток уже 5 шт. или меньше');
 db.stock[0]--;log(o,'Свободный остаток дисков изменился до 5 шт.');return save('Тестовый остаток изменён');
 case 'yes':
 if(o.s===4)return toast('Эта версия уже подтверждена');
 o.s=4;last(o).reply='Подтверждена';log(o,'Подтверждена версия '+o.bills.length);
 return verify(o,false);
 case 'post':return verify(o,true);
 case 'next':o.s++;if(o.s===8)o.fact=now();break;
 case 'delivery':case 'due':return plan(o,a==='due');
 case 'msg':return modal('Сообщение клиенту','<p>Получатель — '+clients[o.c]+'</p><p class="letter">'+esc(message(o))+'</p><p>Черновик. Отправка отключена.</p>');
 case 'delete':return modal('Удалить тестовую заявку?',btn('remove','Удалить','danger')+btn('close','Отмена'));
 case 'remove':db.items=db.items.filter(x=>x!==o);selected='';return save('Заявка удалена');
 default:if(a.startsWith('bill'))return invoice(o,+a.slice(4),false);return
 }
 log(o,stages[o.s]);filter='';save()
}
function verify(o,post){
 if(calculate(o).some((r,i)=>r.n!==last(o).lines[i].n||r.p!==last(o).lines[i].p)){
 invalidate(o);log(o,'Изменились условия. Требуется повторное согласование');record(o);return toast('Остатки изменились. Нужно новое согласование')
 }
 if(post){o.s=5;log(o,'Реализация проведена. Товар закреплён, создано задание на сборку')}
 filter='';save()
}
let pending;
function backup(){
 modal('Копии данных',`<p>Заявок в браузере — ${db.items.length}. Перед очисткой браузера скачайте JSON-файл. На другом устройстве или адресе сайта загрузите его вручную.</p>
 <div class="actions"><a class="primary" data-a="download" download="orders-${now().slice(0,10)}.json" href="data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(db))}">Скачать копию данных</a>${btn('upload','Загрузить копию')}</div><input id="file" hidden type="file" accept=".json,application/json"><p id="result"></p>`);
 $('#file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{
 pending=validate(JSON.parse(await f.text()));
 $('#result').innerHTML='В копии заявок — '+pending.items.length+'. Текущие данные будут заменены. '+btn('restore','Заменить данные','danger')
 }catch{pending=null;$('#result').textContent='Неверный файл. Выберите копию из этого приложения.'}
 e.target.value=''
 }
}

function validate(d){
 const ok=x=>{if(!x)throw Error('format')},num=x=>Number.isSafeInteger(x)&&x>=0;
 const vec=(a,f)=>Array.isArray(a)&&a.length===5&&a.every(f);
 ok(d.version===1&&num(d.next)&&d.next>0&&Array.isArray(d.items)&&vec(d.stock,num)&&vec(d.bind,x=>[-1,0,1].includes(x)));
 const ids=new Set(),docs=new Set(),remain=[...d.stock];
 for(const o of d.items){
 ok(typeof o.id==='string'&&o.id&&!ids.has(o.id)&&num(o.s)&&o.s<stages.length&&num(o.c)&&o.c<5&&[-1,0,1].includes(o.price));
 ids.add(o.id);ok(num(o.doc)&&o.doc<d.next&&(!o.doc||!docs.has(o.doc)));docs.add(o.doc);
 ok(vec(o.q,n=>num(n)&&n<=99999)&&o.q.some(Boolean)&&Array.isArray(o.events)&&Array.isArray(o.bills)&&Boolean(o.doc)===Boolean(o.bills.length));
 ok(['id','note','issue','text','trip','created','due','depart','delivery','fact'].every(k=>typeof(o[k]??'')==='string')&&o.events.every(x=>typeof x==='string'));
 for(const b of o.bills)ok(num(b.client)&&b.client<5&&[0,1].includes(b.price)&&typeof b.reply==='string'&&vec(b.lines,(r,i)=>num(r.q)&&num(r.a)&&r.n===Math.min(r.q,r.a)&&r.p===tariffs[b.price][i]));
 ok(typeof o.issue==='string'&&typeof o.text==='string'&&typeof o.note==='string'&&typeof o.manual==='boolean');
 if(o.s>=2&&o.s<=9){
 ok(o.doc&&last(o).lines.every((r,i)=>r.q===o.q[i])&&last(o).client===o.c&&last(o).price===o.price);
 if(shipped(o))last(o).lines.forEach((r,i)=>ok((remain[i]-=r.n)>=0))
 }
 }
 return d
}
dialog.addEventListener('close',()=>{if(!dialog.open)document.body.appendChild($('#toast'))});
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-a]');if(b)action(b.dataset.a,b.dataset.id)
});
document.addEventListener('change',e=>{if(e.target.id==='filter'){filter=e.target.value;selected='';render()}});
try{const raw=localStorage.getItem(key);if(raw)db=validate(JSON.parse(raw));render()}
catch{$('#screen').textContent='Не удалось прочитать хранилище браузера. Проверьте доступ или загрузите копию.'}
setInterval(()=>{if(!dialog.open&&db.items.some(late))render()},30000);


// Calendar data is public. Orders never leave the browser.
const calendarKey='orders-calendar-ru';
const dayKey=()=>new Date(Date.now()+5*3600000).toISOString().slice(0,10);
const shortDay=iso=>new Date(iso+'T00:00:00Z').toLocaleDateString('ru-RU',{
  day:'numeric',month:'long',timeZone:'UTC'
});
function validCalendar(c){
 if(!c||!Number.isFinite(Date.parse(c.updated_at))||!c.days)return false;
 const keys=Object.keys(c.days).sort();
 return keys.length===91 && keys.every((k,i)=>/^\d{4}-\d\d-\d\d$/.test(k)
   && ['рабочий','выходной'].includes(c.days[k])
   && Date.parse(k)===Date.parse(keys[0])+i*86400000);
}
function deliveryDays(o){
 if(!o?.delivery||o.s===9)return '';
 const today=dayKey(), end=o.delivery.slice(0,10);
 if(end<today)return 'Плановая дата доставки прошла.';
 const days=calendar?.days;
 if(!days?.[today]||!days[end])return 'На этот срок нет данных календаря.';
 const count=Object.keys(days).filter(k=>k>today&&k<=end&&days[k]==='рабочий').length;
 return 'Рабочих дней до доставки — '+count+' (без сегодняшнего дня, включая дату доставки). '+
   (days[end]==='выходной'?'Доставка выпадает на выходной.':'');
}
function showCalendar(saved){
 const box=$('#calendar'),today=dayKey(),days=calendar?.days;
 if($('#workdays'))$('#workdays').textContent=deliveryDays(current());
 if(!days?.[today]){
   box.textContent=location.protocol==='file:'?'Календарь доступен в опубликованном приложении.':
    'Календарь недоступен. Проверьте подключение и откройте приложение снова. Заявки работают.';
   return;
 }
 const future=Object.keys(days).sort().filter(k=>k>today);
 const next=future.find(k=>days[k]==='рабочий');
 const first=future.find(k=>days[k]==='выходной');
 let end=first;
 for(const k of future){
   if(k<=first)continue;
   if(days[k]!=='выходной')break;
   end=k;
 }
 const range=first?shortDay(first).replace(' ',' ')+(first===end?'':' — '+shortDay(end).replace(' ',' ')):'нет данных';
 const stale=Date.now()-Date.parse(calendar.updated_at)>86400000;
 box.innerHTML=`<div><strong>Сегодня, ${shortDay(today)}</strong>
 <span class="status">${days[today]} день</span></div>
 <div>Следующий рабочий день <b>${next?shortDay(next):'нет данных'}</b></div>
 <div>Ближайшие выходные <b>${range}</b></div>
 <small>Россия · пятидневка · isDayOff<br>${saved||stale?'Сохранённые данные · ':''}Обновлено ${date(calendar.updated_at)} (ЕКБ)</small>`;
}
async function loadCalendar(){
 if(location.protocol==='file:'||!navigator.onLine)return showCalendar(true);
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),9000);
 try{
   const response=await fetch('./data.json',{cache:'no-store',signal:controller.signal});
   if(!response.ok)throw Error('calendar');
   const data=await response.json();
   if(!validCalendar(data))throw Error('format');
   if(!calendar||Date.parse(data.updated_at)>=Date.parse(calendar.updated_at)){
     calendar=data;
     try{localStorage.setItem(calendarKey,JSON.stringify(data))}catch{}
   }
   showCalendar(false);
 }catch{showCalendar(true)}
 finally{clearTimeout(timeout)}
}
try{
 const cached=JSON.parse(localStorage.getItem(calendarKey));
 if(validCalendar(cached)){calendar=cached;showCalendar(true)}
}catch{}
loadCalendar();
window.addEventListener('online',loadCalendar);
window.addEventListener('offline',()=>showCalendar(true));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadCalendar()});
setInterval(()=>{if(!document.hidden)loadCalendar()},15*60*1000);
