(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const data = window.REFS, limit = 36, holdMode = '분류 보류';
  const collate = new Intl.Collator('ko', {numeric:true}).compare;
  const rows = Array.isArray(data?.rows) ? data.rows : [];
  const modes = Array.isArray(data?.modes) ? [...data.modes].sort((a,b)=> +a.order - +b.order) : [];
  const ranks = new Map(modes.map((m,i)=>[m.mode,i]));
  const str = v => String(v ?? ''), norm = v => str(v).normalize('NFKC').toLocaleLowerCase('ko').replace(/\s+/g,'');
  const searchable = rows.map(r=>norm(r.id)+'\n'+norm(r.subject));
  const el = (tag,cl,txt) => {const e=document.createElement(tag); if(cl)e.className=cl; if(txt!=null)e.textContent=txt; return e;};
  const options = (all, values) => [{value: '', label: all}, ...values.map(value => ({value, label: value}))];
  const byMode = (a,b)=>(ranks.get(a)??1e9)-(ranks.get(b)??1e9)||collate(a,b);
  const categories = [...new Set([...modes.map(m => m.mode), ...rows.map(r => r.mode)].filter(Boolean))].sort(byMode);
  const mode = referenceSelect($('mode'), options('전체 대분류', categories));
  const subtype = referenceSelect($('sub'));
  const sort = referenceSelect($('sort'), [
    {value: 'type', label: '분류순'},
    {value: 'new', label: '최신 연도순'},
    {value: 'id', label: '문항 ID순'},
  ]);
  const held = r => r.placement==='보류'||r.mode===holdMode||r.basis==='재검토 필요';
  const allowed = r => (!held(r)||$('hold').checked||$('mode').value===holdMode)&&(!$('mode').value||r.mode===$('mode').value);
  function subtypes(value) {
    const available = [...new Set(rows.filter(allowed).map(r => r.sub).filter(Boolean))].sort(collate);
    subtype.replace(options('전체 세부 유형', available), value);
  }
  let matches=[], current=0;
  function update(){
    const terms=$('query').value.trim().split(/\s+/).map(norm), sub=$('sub').value, order=$('sort').value;
    matches=rows.filter((r,i)=>allowed(r)&&(!sub||sub===r.sub)&&terms.every(t=>searchable[i].includes(t)));
    matches.sort((a,b)=> (order==='type'?(byMode(a.mode,b.mode)||collate(str(a.sub),str(b.sub))):0)||
      (order!=='id' ? collate(str(b.year),str(a.year)) : 0)||collate(str(a.id),str(b.id))||collate(str(a.file),str(b.file)));
    current=0; render();
  }
  function card(r){
    const c=el('article','card'), link=el('a','thumb'), img=el('img'), body=el('div','body');
    link.href='./'+str(r.file).split('/').map(encodeURIComponent).join('/'); link.target='_blank'; link.rel='noopener'; link.setAttribute('aria-label',str(r.id)+' 원본 이미지 열기 (새 탭)');
    img.loading='lazy'; img.decoding='async'; img.alt=str(r.subject)+' '+str(r.id)+' 이미지'; img.src=link.href; link.append(img);
    const chips=el('div'); for(const v of [r.scope,r.placement].filter(Boolean)) chips.append(el('span','tag',v));
    const num=str(r.number).trim(); const label=[r.year,r.exam,r.subject,num&&(/번$/.test(num)?num:num+'번')].filter(Boolean).join(' · ');
    body.append(chips,el('h3','id',r.id),el('div','type',[r.mode,r.sub].filter(Boolean).join(' › ')),el('div','meta',label));
    const details=el('details'); details.append(el('summary','','분류 근거 · 파일 경로'));
    for(const [k,v] of [['분류 근거',r.basis],['근거 자료',r.evidence]]) if(v)details.append(el('p','field',k+': '+str(v)));
    const code=el('code','path',r.file), copy=el('button','copy','상대 경로 복사'), msg=el('span','notice'); copy.type='button';msg.setAttribute('role','status');
    copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(str(r.file));msg.textContent='복사했습니다.';}catch{
      const selection=window.getSelection(), range=document.createRange();range.selectNodeContents(code);selection.removeAllRanges();selection.addRange(range);
      let ok=false;try{ok=document.execCommand('copy');}catch{} msg.textContent=ok?'복사했습니다.':'선택한 경로를 직접 복사하세요.';
    }});details.append(code,copy,msg);body.append(details);c.append(link,body);return c;
  }
  function render(){const total=matches.length, pages=Math.ceil(total/limit), start=current*limit;
    $('grid').replaceChildren(...matches.slice(start,start+limit).map(card));
    $('count').textContent=total ? `${(start+1).toLocaleString('ko')}~${Math.min(start+limit,total).toLocaleString('ko')} / ${total.toLocaleString('ko')}건`:'0건';
    $('empty').hidden=!!total; $('empty').textContent=Array.isArray(data?.rows)?'조건에 맞는 자료가 없습니다. 검색어나 분류를 바꿔 보세요.':'목록을 읽지 못했습니다. ZIP 전체를 압축 해제한 뒤, 목록.js와 같은 폴더에 있는 index.html을 다시 여세요.';
    $('pages').textContent=pages?`${current+1} / ${pages}페이지`:'';$('prev').disabled=current===0;$('next').disabled=current+1>=pages;document.querySelector('nav').hidden=pages<=1;
  }
  function flip(n){current+=n;render();$('resultTitle').focus();$('resultTitle').scrollIntoView({block:'start'});}
  $('prev').onclick=()=>flip(-1);$('next').onclick=()=>flip(1);
  $('mode').onchange = () => { subtypes(''); update(); };
  $('hold').onchange=()=>{subtypes();update();}; $('sub').onchange=$('sort').onchange=$('query').oninput=update;
  $('reset').onclick = () => {
    mode.set('');
    sort.set('type');
    $('query').value = '';
    $('hold').checked = false;
    subtypes('');
    update();
  };
  subtypes(); update();
})();
