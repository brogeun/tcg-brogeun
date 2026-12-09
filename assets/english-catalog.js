/* English data uses the Japanese catalog panel and price-detail styles. */
(() => {
  'use strict';
  const VERSION='20261210-sales',cache=new Map(),size=24,cardsPerPage=18;
  let setImageManifest=null,ready=null,imageReady=null,renderRequest=0;
  let lastSetQuery=null;
  let catalog=null,names={},language=window.ChineseCatalog?.initialLanguage||'ja',page=1,active=null,currentCard=null,cardPage=1,cardQuery='',cardRarities=[],cardScroll=0,request=0,opener=null;
  const routeRun=()=>typeof _FEATURE_ROUTE_RUN==='undefined'?null:_FEATURE_ROUTE_RUN;
  const initialRoute={hash:location.hash,search:location.search,intent:Number(window._CI_USER_INTENT)||0,tab:typeof CI_TAB==='undefined'?null:CI_TAB,run:routeRun()};
  const inCardInfo=()=>!document.body?.dataset?.page||document.body.dataset.page==='cardinfo';
  const initialCurrent=()=>routeRun()===initialRoute.run&&inCardInfo()&&location.hash==='#cardinfo'&&location.search===initialRoute.search&&initialRoute.hash==='#cardinfo'&&(Number(window._CI_USER_INTENT)||0)===initialRoute.intent&&CI_TAB===initialRoute.tab&&request===0;
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money=c=>{if(!Number.isSafeInteger(c)||c<=0)return null;const won=window.TCGFX?.getState?.().available===false?null:window.TCGFX?.convert?.(c/100,'USD');return Number.isFinite(won)&&won>0?'₩'+Math.floor(won).toLocaleString('ko-KR'):'환율 확인 중';};
  const name=c=>names[c.name]||c.name;
  const searchText=s=>String(s||'').toLocaleLowerCase().replace(/\s/g,'');
  const gradeNames=['PSA 10','PSA 9','싱글카드','BGS 10 BL','BGS 10 GL','BGS 9.5'];
  const validPrice=(price,grade='PSA 10')=>price?.language==='en'&&price.grade===grade&&price.currency==='USD';
  const ebayItem=url=>/^https:\/\/www\.ebay\.(?:com|co\.uk|ca|com\.au|de|es|fr|it)\/itm\/(\d+)$/.exec(url||'')?.[1];
  const fanaticsLot=url=>/^https:\/\/www\.fanaticscollect\.com\/(weekly|buy-now)\/([a-f0-9-]{36})(?:\/[a-z0-9-]+)?$/.exec(url||'');
  const priceBasis={
    item_price:'상품 판매가',
    buyer_premium_included:'구매자 수수료 포함',
    reported:'기록 가격 · 수수료 미확인'
  };
  function priceSource(price,grade){
    if(!validPrice(price,grade))return null;
    const url=price.sourceUrl||'';
    if(/^https:\/\/www\.pricecharting\.com\/game\/pokemon-[a-z0-9-]+\/[a-z0-9%'()-]+$/.test(url))return {name:'PriceCharting',url};
    if(price.source==='Masterball'&&/^https:\/\/masterball\.io\/cards\/[a-z0-9-]+$/.test(url))return {name:'Masterball',url};
    return null;
  }
  function hasSaleAmount(row){
    return Number.isSafeInteger(row.priceCents)&&row.priceCents>0&&/^\d{4}-\d{2}-\d{2}$/.test(row.date||'')&&Number.isFinite(Date.parse(row.date));
  }
  function completedSales(card){
    const sales=new Map();
    for(const row of card.completedSales||[]){
      if(row.language!=='en'||row.currency!=='USD'||row.number!==card.number||!row.printing||!gradeNames.includes(row.grade))continue;
      if(!hasSaleAmount(row))continue;
      const ebay=ebayItem(row.url),fanatics=fanaticsLot(row.url);
      if(ebay&&row.basis==='item_price')sales.set('ebay:'+ebay,{...row,source:'eBay'});
      else if(fanatics?.[1]==='weekly'&&row.basis==='buyer_premium_included')sales.set('fanatics:'+fanatics[2],{...row,source:'Fanatics Collect'});
      else if(fanatics?.[1]==='buy-now'&&row.basis==='item_price')sales.set('fanatics:'+fanatics[2]+':'+row.date,{...row,source:'Fanatics Collect'});
    }
    // Older imports report PriceCharting's values and carry an eBay listing link.
    if(validPrice(card.psa10)){
      for(const row of card.psa10.sales||[]){
        const ebay=ebayItem(row.url),key='ebay:'+ebay;
        if(!ebay||sales.has(key)||!hasSaleAmount(row))continue;
        sales.set(key,{...row,grade:'PSA 10',basis:'reported',source:'PriceCharting · eBay'});
      }
    }
    return [...sales.values()].sort((a,b)=>b.date.localeCompare(a.date));
  }
  const icon=n=>`<svg class="px-icon" viewBox="0 0 24 24" aria-hidden="true">${({expand:'<path d="M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',back:'<path d="m12 5-7 7 7 7M5 12h14"/>',share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/>',external:'<path d="M14 3h7v7M21 3l-9 9M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>'})[n]||''}</svg>`;
  const SET_IMAGE_LABELS={'booster-box':'부스터 박스','elite-trainer-box':'엘리트 트레이너 박스','booster-bundle':'부스터 번들','booster-pack':'부스터 팩','theme-deck':'구성 덱','collection':'컬렉션 상품',logo:'세트 로고'};
  function trustedSetImage(value,kind,productId){
    if(typeof value!=='string')return false;
    if(kind==='logo')return /^https:\/\/static\.tcgcollector\.com\/content\/images\/[a-f0-9]{2}\/[a-f0-9]{2}\/[a-f0-9]{2}\/[a-f0-9]{64}\.(?:png|webp|svg|jpe?g)$/.test(value)||/^https:\/\/images\.pokemontcg\.io\/[a-z0-9-]{1,32}\/logo\.png$/.test(value);
    if(!/^\d+$/.test(String(productId||''))||!Object.hasOwn(SET_IMAGE_LABELS,kind)||kind==='logo')return false;
    return new RegExp('^https://(?:product-images\\.tcgplayer\\.com/(?:fit-in/\\d+x\\d+/)?'+productId+'\\.(?:jpg|png|webp)|tcgplayer-cdn\\.tcgplayer\\.com/product/'+productId+'_(?:in_\\d+x\\d+|\\d+w)\\.(?:jpg|png|webp))$').test(value);
  }
  function imageSources(set){
    const row=setImageManifest?.sets?.[set.code],sources=[];
    if(row?.code===set.code&&Array.isArray(row.sources))for(const source of row.sources){
      if(!trustedSetImage(source.image,source.kind,source.productId))continue;
      if(source.kind!=='logo'&&(!source.name||!new RegExp('^https://www\\.tcgplayer\\.com/product/'+source.productId+'(?:/[A-Za-z0-9%._~-]+)?$').test(source.sourceUrl||'')))continue;
      if(!sources.some(item=>item.image===source.image))sources.push({...source,label:source.kind==='theme-deck'&&source.scope==='shared-trainer-kit-package'&&source.memberCodes?.includes(set.code)?'트레이너 키트 · 공용 패키지':source.scope==='catalogue-package-image-only'&&source.memberCodes?.length>1&&source.memberCodes.includes(set.code)?'공용 패키지 · 구성 덱':SET_IMAGE_LABELS[source.kind]});
    }
    if(row?.originalImageStatus!=='broken'&&trustedSetImage(set.image,'logo')&&!sources.some(item=>item.image===set.image))sources.push({image:set.image,kind:'logo',label:SET_IMAGE_LABELS.logo});
    return sources;
  }
  function setImage(set,detail=false){
    const source=imageSources(set)[0],description=source?`${set.name} · ${source.label}${source.name?' · '+source.name:''}`:`${set.name} · 이미지 미확인`;
    return `<span class="enc-set-image ${detail?'ci-panel-thumb enc-set-image-detail':''}" data-enc-image-code="${esc(set.code)}"><img ${source?`src="${esc(source.image)}"`:'hidden'} alt="${esc(description)}" loading="lazy" decoding="async" data-enc-source-index="0" onerror="window.EnglishCatalog?.advanceSetImage(this)"><span class="enc-set-image-empty" ${source?'hidden':''}><strong>${esc(set.displayCode||set.code.replace(/^EN-/,''))}</strong><span>이미지 미확인</span></span><span class="enc-set-image-label" ${source?'':'hidden'}>${esc(source?.label||'')}</span></span>`;
  }
  function applySetImage(wrapper,set,index=0){
    const img=wrapper.querySelector('img'),empty=wrapper.querySelector('.enc-set-image-empty'),label=wrapper.querySelector('.enc-set-image-label');if(!img||!empty||!label)return;
    const source=imageSources(set)[index];img.dataset.encSourceIndex=String(index);img.hidden=!source;empty.hidden=!!source;label.hidden=!source;
    label.textContent=source?.label||'';img.alt=source?`${set.name} · ${source.label}${source.name?' · '+source.name:''}`:`${set.name} · 이미지 미확인`;
    if(source)img.src=source.image;else img.removeAttribute('src');
  }
  function advanceSetImage(img){
    const wrapper=img?.closest?.('[data-enc-image-code]'),set=catalog?.sets.find(row=>row.code===wrapper?.dataset.encImageCode);if(!set)return;
    applySetImage(wrapper,set,Math.max(0,Number(img.dataset.encSourceIndex)||0)+1);
  }
  function refreshSetImages(){
    for(const wrapper of document.querySelectorAll?.('[data-enc-image-code]')||[]){const set=catalog?.sets.find(row=>row.code===wrapper.dataset.encImageCode);if(set)applySetImage(wrapper,set);}
  }
  async function json(path){const response=await fetch(path+'?v='+VERSION);if(!response.ok)throw Error('English catalog unavailable');return response.json();}
  function ensureImages(){
    if(setImageManifest)return Promise.resolve(setImageManifest);
    if(!imageReady){
      const pending=json('/data/english-set-images.json').then(data=>{
        if(data.schemaVersion!==1||data.language!=='en'||!data.sets||Array.isArray(data.sets))throw Error('Invalid English image metadata');
        setImageManifest=data;refreshSetImages();return data;
      }).catch(error=>{if(imageReady===pending)imageReady=null;throw error;});
      imageReady=pending;
    }
    return imageReady;
  }
  function ensureData(){
    // Image evidence improves covers independently of the required names/catalog.
    void ensureImages().catch(()=>{});
    if(catalog)return Promise.resolve(catalog);
    if(!ready){
      const pending=Promise.all([json('/data/english-catalog.json'),json('/data/english-card-names-ko.json')]).then(([data,ko])=>{
        if(data.schemaVersion!==1||!Array.isArray(data.sets)||ko.schemaVersion!==1||!ko.names||typeof ko.names!=='object'||Array.isArray(ko.names))throw Error('Invalid English catalog');
        if(!data.sets.some(set=>set.code==='EN-DLR'))data.sets.unshift({"code":"EN-DLR","name":"Delta Reign","language":"en","brand":"pokemon","displayCode":"DLR","cardCount":141,"release":"2026.11.06"});
        catalog=data;names=ko.names;return data;
      }).catch(error=>{if(ready===pending)ready=null;throw error;});
      ready=pending;
    }
    return ready;
  }
  function art(card,detail=false){
    if(/^me06-\d{3}$/.test(card.sourceId||'') && card.sourceId==='me06-'+card.officialNumber){
      return '<img src="https://assets.tcgdex.net/en/me/me06/'+card.officialNumber+'/high.webp" style="max-width:100%;max-height:100%;object-fit:contain" alt="'+esc(name(card))+'">';
    }
    const s=card.sprite;
    if(!/^images\/pokemon-en-sheets\/[A-Za-z0-9-]+\.webp$/.test(card.image||'')||!s||![s.col,s.row,s.cols,s.rows].every(Number.isInteger)||s.col<0||s.row<0||s.col>=s.cols||s.row>=s.rows)return '<span class="enc-no-art">이미지 없음</span>';
    return `<span class="enc-art ${detail?'enc-art-detail':''}" role="img" aria-label="${esc(name(card))}"><img src="/${esc(card.image)}" alt="" loading="lazy" style="width:${s.cols*100}%;height:${s.rows*100}%;left:${-s.col*100}%;top:${-s.row*100}%" onerror="this.hidden=true;this.parentElement.setAttribute('aria-label','이미지 로딩 실패')"></span>`;
  }
  function pages(current,total,attr){
    const first=Math.max(1,Math.min(current-2,total-4));
    return `<button type="button" ${attr}="1" aria-label="맨 처음 페이지" ${current<=1?'disabled':''}>«</button><button type="button" ${attr}="${current-1}" aria-label="이전 페이지" ${current<=1?'disabled':''}>‹</button>`+Array.from({length:Math.min(5,total)},(_,i)=>first+i).map(n=>`<button type="button" ${attr}="${n}" aria-label="${n}페이지" ${current===n?'aria-current="page"':''}>${n}</button>`).join('')+`<button type="button" ${attr}="${current+1}" aria-label="다음 페이지" ${current>=total?'disabled':''}>›</button><button type="button" ${attr}="${total}" aria-label="맨 마지막 페이지" ${current>=total?'disabled':''}>»</button>`;
  }
  function ensureLanguages(){
    document.getElementById('ciLanguageTabs')?.remove();const list=document.getElementById('cardInfoList');if(!list)return;
    let bar=document.getElementById('encLanguages');if(!bar){bar=document.createElement('div');bar.id='encLanguages';bar.className='enc-languages hub-secondary-tabs';list.before(bar);}
    bar.hidden=CI_TAB!=='pokemon';bar.innerHTML=['ja','en','zh-CN'].map(l=>`<button class="tab ${language===l?'active':''}" type="button" data-enc-language="${l}" aria-pressed="${language===l}">${l==='zh-CN'?'중판':l==='en'?'영판':'일판'}</button>`).join('');
  }
  function render(){
    ensureLanguages();const list=document.getElementById('cardInfoList');if(!list)return;list.classList.add('enc-set-list');
    const own=++renderRequest,run=routeRun(),route=location.hash,search=location.search,intent=Number(window._CI_USER_INTENT)||0;
    const current=()=>own===renderRequest&&language==='en'&&CI_TAB==='pokemon'&&inCardInfo()&&routeRun()===run&&location.hash===route&&location.search===search&&(Number(window._CI_USER_INTENT)||0)===intent;
    if(!catalog){
      list.innerHTML='<p role="status">영문판 목록 불러오는 중…</p>';
      void ensureData().then(()=>{if(current())render();}).catch(()=>{if(current())listError(list);});
      return;
    }
    void ensureImages().catch(()=>{});
    const q=searchText(CI_QUERY),sets=catalog.sets.filter(s=>searchText([s.name,s.code,s.displayCode,s.release].join(' ')).includes(q));
    if(q!==lastSetQuery){page=1;lastSetQuery=q;}
    const total=Math.max(1,Math.ceil(sets.length/size));page=Math.min(page,total);
    list.innerHTML=sets.slice((page-1)*size,page*size).map(s=>`<button type="button" class="set-tile enc-set" data-enc-set="${esc(s.code)}" aria-label="${esc(s.name)} 수록 카드"><span class="set-tile-img">${setImage(s)}</span><span class="set-tile-body"><span class="set-tile-code">${esc(s.displayCode||s.code)}</span><span class="set-tile-name">${esc(s.name)}</span><span class="set-tile-meta">발매일: ${esc(s.release||'미정')}</span></span></button>`).join('')+(!sets.length?'<p>검색 결과가 없습니다.</p>':'')+`<nav class="ci-panel-pages enc-pages" aria-label="세트 페이지 이동">${pages(page,total,'data-enc-page')}</nav>`;
  }
  function listError(list,code='',cardId=''){
    if(!list)return;list.classList.add('enc-set-list');list.dataset.catalogLanguage='en';
    list.innerHTML='<p role="status">영문판 목록을 불러오지 못했습니다. <button type="button" '+(code?'data-enc-retry-set="'+esc(code)+'" data-enc-retry-card="'+esc(cardId||'')+'"':'data-enc-retry-list')+'>다시 시도</button></p>';
  }
  function quote(card){const p=card.psa10;if(!validPrice(p))return 'PSA10 미수집';return money(p.sourcePriceCents)?`PSA10 ${p.status==='available'?'참고가':p.status==='unverified'?'참고가 · 확인 필요':'추정가'} ${money(p.sourcePriceCents)}`:p.status==='no-price'?'PSA10 가격 없음':'PSA10 미수집';}
  function header(back=false){return `<div class="ci-panel-head">${back?`<button type="button" data-enc-back aria-label="수록 카드로 돌아가기">${icon('back')}</button>`:''}<button type="button" data-enc-expand aria-label="패널 전체화면 전환" aria-pressed="false">${icon('expand')}</button><span class="enc-head-space"></span><button type="button" data-enc-share aria-label="${back?'카드':'세트'} 정보 공유">${icon('share')}</button><button type="button" data-enc-close aria-label="${back?'카드':'세트'} 정보 닫기">${icon('close')}</button></div>`;}
  function panel(html,title){
    const expanded=document.getElementById('anyModal')?.classList.contains('ci-expanded');openAnyModal(html,'wide');const modal=document.getElementById('anyModal');
    modal.classList.add('ci-panel');modal.classList.toggle('ci-expanded',!!expanded);modal._ciOpener=opener;
    const box=modal.querySelector('.modal-box');box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby',title);
    modal.querySelector('[data-enc-expand]')?.setAttribute('aria-pressed',String(!!expanded));
    modal.querySelector('button')?.focus({preventScroll:true});
  }
  function setBody(){
    if(!active||!document.getElementById('encCardGrid'))return;
    const q=searchText(cardQuery),rarityFiltered=window.CardRarityFilters?.filter(active.cards,cardRarities)||active.cards,filtered=rarityFiltered.filter(c=>searchText(name(c)+' '+c.name+' '+c.number).includes(q));const total=Math.max(1,Math.ceil(filtered.length/cardsPerPage));cardPage=Math.max(1,Math.min(cardPage,total));
    document.getElementById('encCardGrid').innerHTML=filtered.slice((cardPage-1)*cardsPerPage,cardPage*cardsPerPage).map(c=>`<button type="button" class="set-card-item enc-card" data-enc-card="${esc(c.sourceId)}" aria-label="${esc(name(c))} ${esc(c.number)} 카드 정보"><span class="set-card-img enc-card-image">${art(c)}</span><span class="set-card-num"><strong>${esc(name(c))}</strong><span>${esc(c.number)}</span></span></button>`).join('')||'<p>검색 결과가 없습니다.</p>';
    document.getElementById('encCardPages').innerHTML=pages(cardPage,total,'data-enc-card-page');document.getElementById('encCardCount').innerHTML=`총 ${active.cardCount} 카드 수록${q||cardRarities.length?` · ${cardRarities.length?'필터':'검색'} ${filtered.length}장`:''}<span>카드를 클릭하여 시세를 확인해보세요 · ${cardPage} / ${total} 페이지</span>`;
    window.CardRarityFilters?.mount(document.getElementById('encRarityFilters'),{cards:active.cards,selected:cardRarities,onChange(next){cardRarities=next;cardPage=1;cardScroll=0;setBody();const scroll=document.querySelector('#anyModal .enc-scroll');if(scroll)scroll.scrollTop=0;}});
  }
  function setModal(restore=false){
    const previous=currentCard;currentCard=null;
    panel(`${header()}<div class="ci-panel-info">${setImage(active,true)}<div class="ci-panel-copy"><span class="ci-brand pokemon">포켓몬 · 영판</span><p>${esc(active.displayCode||active.code)}</p><h3 id="encPanelTitle">${esc(active.name)}</h3><p>발매일: ${esc(active.release||'미정')}</p></div></div><div class="ci-panel-scroll enc-scroll"><div class="ci-rarity-summary"><div class="ci-panel-summary" id="encCardCount"></div><div id="encRarityFilters"></div></div><section class="mr-embedded" id="encUSSetMarket" aria-label="미국 밀봉상품 참고가"></section><label class="enc-search">카드 검색<input id="encCardSearch" type="search" placeholder="한글·영문 이름 또는 번호" value="${esc(cardQuery)}"></label><div class="set-card-grid" id="encCardGrid"></div></div><nav id="encCardPages" class="ci-panel-pages" aria-label="수록 카드 페이지 이동"></nav>`,'encPanelTitle');setBody();
    window.MarketReferences?.mountEnglishSet(document.getElementById('encUSSetMarket'),{setCode:active.code});
    if(restore){const scroll=document.querySelector('#anyModal .enc-scroll');if(scroll)scroll.scrollTop=cardScroll;Array.from(document.querySelectorAll('[data-enc-card]')).find(b=>b.dataset.encCard===String(previous?.sourceId))?.focus({preventScroll:true});}
  }
  async function open(code,keep=false,cardId=null){
    window.ChineseCatalog?.cancelPending?.();
    let presented=false;
    const token=++request,intent=Number(window._CI_USER_INTENT)||0,route=location.hash,search=location.search,run=routeRun();opener=document.activeElement;
    const current=()=>token===request&&routeRun()===run&&inCardInfo()&&location.hash===route&&location.search===search&&(Number(window._CI_USER_INTENT)||0)===intent;
    try{
      await ensureData();const set=catalog.sets.find(s=>s.code===code);if(!set||!current())return;
      if(language==='en'&&CI_TAB==='pokemon')render();
      panel(`${header()}<h3 class="enc-loading-title" id="encPanelTitle">${esc(set.name)} · 영판</h3><div class="ci-panel-scroll">카드 불러오는 중…</div>`,'encPanelTitle');presented=true;let data=cache.get(code);
      if(!data){const r=await fetch(`/data/english-sets/${encodeURIComponent(code)}.json?v=${VERSION}`);if(!r.ok)throw Error();data=await r.json();if(data.language!=='en'||data.code!==code||data.cards?.length!==set.cardCount)throw Error();cache.set(code,data);if(cache.size>8)cache.delete(cache.keys().next().value);}
      if(!current()||!document.getElementById('anyModal')?.classList.contains('open')||!document.getElementById('encPanelTitle'))return;
      const rarityCards=await window.CardRarityFilters?.enrich(data.cards,{brand:'pokemon-en',setCode:code})||data.cards;
      if(!current()||!document.getElementById('anyModal')?.classList.contains('open')||!document.getElementById('encPanelTitle'))return;
      const reset=!keep||active?.code!==code;active={...data,cards:rarityCards};if(reset){cardPage=1;cardQuery='';cardRarities=[];cardScroll=0;}setModal();if(cardId)detail(cardId);
    }catch{
      if(!current())return;
      if(!presented){if(language==='en'&&CI_TAB==='pokemon')listError(document.getElementById('cardInfoList'),code,cardId);return;}
      if(document.getElementById('anyModal')?.classList.contains('open')&&document.getElementById('encPanelTitle'))panel(`${header()}<h3 class="enc-loading-title" id="encPanelTitle">영문판 카드</h3><div class="ci-panel-scroll">카드를 불러오지 못했습니다. <button type="button" data-enc-retry-set="${esc(code)}" data-enc-retry-card="${esc(cardId||'')}">다시 시도</button></div>`,'encPanelTitle');
    }
  }
  function dailySales(sales){const days=new Map();for(const s of sales){const d=days.get(s.date)||{date:s.date,total:0,count:0};d.total+=s.priceCents;d.count++;days.set(s.date,d);}return [...days.values()].sort((a,b)=>a.date.localeCompare(b.date)).map(d=>({...d,price:Math.round(d.total/d.count)}));}
  function historyHTML(sales){
    const rows=dailySales(sales);if(!rows.length)return '<div class="px-empty">확인된 판매 기록이 없습니다.</div>';
    const start=Date.parse(rows[0].date),duration=Date.parse(rows.at(-1).date)-start;
    const max=Math.max(...rows.map(r=>r.price)),min=Math.min(...rows.map(r=>r.price)),spread=max-min||Math.max(max*.1,100),vol=Math.max(...rows.map(r=>r.count)),x=i=>70+(duration?(Date.parse(rows[i].date)-start)/duration*480:240),y=r=>max===min?95:145-(r.price-min)/spread*100;
    return `<svg viewBox="0 0 580 204" role="img" aria-label="공개 판매 기록 날짜별 평균 가격과 기록 수"><path d="M65 45H555M65 145H555" stroke="#EDECE8" fill="none"/>${rows.map((r,i)=>`<rect x="${x(i)-6}" y="${180-r.count/vol*45}" width="12" height="${r.count/vol*45}" fill="#CFE8E5"><title>${r.date} · 공개 기록 ${r.count}건</title></rect>`).join('')}<polyline points="${rows.map((r,i)=>`${x(i)},${y(r)}`).join(' ')}" stroke="#087D7D" stroke-width="2" fill="none"/>${rows.map((r,i)=>`<circle cx="${x(i)}" cy="${y(r)}" r="3" fill="#087D7D"><title>${r.date} · 평균 ${money(r.price)} · ${r.count}건</title></circle>`).join('')}<g fill="#888780" font-size="11"><text x="5" y="47">${money(max)}</text><text x="5" y="147">${money(min)}</text><text x="65" y="198">${rows[0].date}</text>${rows.length>1?`<text x="555" y="198" text-anchor="end">${rows.at(-1).date}</text>`:''}</g></svg>`;
  }
  function gradeQuote(card,grade,sales){
    const price=grade==='PSA 10'?card.psa10:card.gradePrices?.[grade];
    const source=priceSource(price,grade);
    if(source&&Number.isSafeInteger(price.sourcePriceCents)&&price.sourcePriceCents>0){
      const date=price.asOf||price.fetchedAt?.slice(0,10);
      return {...source,cents:price.sourcePriceCents,label:`추정 참고가${date?' · '+date:''}`};
    }
    const recent=sales.find(sale=>sale.grade===grade&&sale.basis!=='reported');
    if(!recent)return null;
    return {name:recent.source,url:recent.url,cents:recent.priceCents,label:`최근 확인 거래 · ${recent.printing} · ${recent.date} · ${priceBasis[recent.basis]}`};
  }
  function historyGroups(sales){
    const groups=new Map();
    for(const sale of sales){
      const key=JSON.stringify([sale.grade,sale.printing||'',sale.basis,sale.source]);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(sale);
    }
    return [...groups.values()].sort((a,b)=>
      gradeNames.indexOf(a[0].grade)-gradeNames.indexOf(b[0].grade)||
      b.length-a.length);
  }
  function historySection(groups,sales,fxDate){
    const first=groups[0]||[];
    const labels=groups.map(([sale])=>[sale.grade,sale.printing,sale.source,priceBasis[sale.basis]].filter(Boolean).join(' · '));
    return `<section>
      <div class="px-section-head"><h2>가격 · 거래량 히스토리</h2></div>
      ${groups.length>1?`<label class="enc-sale-filter">거래 기록 <select id="encSaleGroup">${labels.map((label,i)=>`<option value="${i}">${esc(label)}</option>`).join('')}</select></label>`:labels.length?`<p class="px-chart-note">${esc(labels[0])}</p>`:''}
      <div class="px-chart" id="encSaleChart">${historyHTML(first)}</div>
      ${sales.length?`<p class="px-chart-note">날짜별 평균 기록 가격과 공개 기록 수${fxDate?' · 원화 환율 기준 '+esc(fxDate):''}</p>`:''}
      </section><section>
      <div class="px-section-head"><h2>판매 기록</h2><span class="px-chart-note">공개 기록 ${sales.length}건</span></div>
      ${sales.length?`<table class="px-table enc-sales"><thead><tr><th scope="col">판매일</th><th scope="col">등급</th><th scope="col">판매가 · 원화</th><th scope="col">출처</th></tr></thead>
        <tbody>${sales.map(s=>`<tr><td>${esc(s.date)}</td><td>${esc(s.grade)}${s.printing?`<br><small>${esc(s.printing)}</small>`:''}</td><td>${money(s.priceCents)}<br><small>${priceBasis[s.basis]}</small></td><td><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.source)} ↗</a></td></tr>`).join('')}</tbody></table>`:'<p class="px-chart-note">확인된 판매 내역이 없습니다.</p>'}
      </section>`;
  }
  function detail(id){
    const c=active?.cards.find(c=>String(c.sourceId)===String(id));if(!c)return;cardScroll=document.querySelector('#anyModal .enc-scroll')?.scrollTop??cardScroll;currentCard=c;
    const sales=completedSales(c),groups=historyGroups(sales);
    const quotes=gradeNames.map(grade=>gradeQuote(c,grade,sales)),source=quotes[0];
    const fxDate=window.TCGFX?.getState?.().date;
    const rarityLabel=window.CardRarityFilters?.metadata(c)?.label||c.rarity||'—',rarityEvidence=window.CardRarityFilters?.evidenceHtml(c)||'';
    const priceBox=`<section class="px-price-box" aria-label="등급별 시세">
      <div class="px-price-head"><div><div class="px-current-label">PSA 10 기준 · 원화</div><div class="px-current">${source?money(source.cents):'—'}</div></div>
        <div class="px-source">${icon('info')}<span>${source?esc(source.label):'가격 미수집'}</span></div></div>
      <div class="px-grades">${gradeNames.map((grade,i)=>{
        const quote=quotes[i];
        return `<div class="px-grade" ${i===0?'aria-current="true"':''}><span class="px-grade-label">${grade}</span><span class="px-grade-price" ${i===2?'id="encSingleCardPrice"':''}>${quote?`${money(quote.cents)}<br><small><a href="${esc(quote.url)}" target="_blank" rel="noopener noreferrer">${esc(quote.name)}</a> · ${esc(quote.label)}</small>`:'—'}</span></div>`;
      }).join('')}</div>
      ${fxDate?`<p class="px-chart-note">원화 환율 기준 ${esc(fxDate)}</p>`:''}
      </section>`;
    panel(`${header(true)}<div class="ci-panel-scroll enc-detail-scroll"><article class="px-detail enc-detail"><section class="px-summary" aria-label="카드 기본 정보"><div class="px-art enc-detail-art">${art(c,true)}</div><div class="px-summary-main"><div class="px-summary-top"><span class="px-badge">포켓몬 · 영판</span></div><h1 class="px-title" id="encCardTitle">${esc(name(c))}</h1>${name(c)!==c.name?`<p class="px-original">${esc(c.name)}</p>`:''}<p class="px-pack">${esc(active.displayCode||active.code)} · ${esc(active.name)}</p><p class="px-pack">${esc(c.number)} · ${esc(rarityLabel)}</p></div><div class="px-actions"><button type="button" class="px-btn primary" data-enc-back>수록 카드 보기</button>${source?`<a class="px-btn" href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${icon('external')}${esc(source.name)}</a>`:''}</div></section><div class="px-content">${priceBox}<section id="encMarketHistory" hidden></section>${historySection(groups,sales,fxDate)}
      <section><div class="px-section-head"><h2>카드 정보</h2></div><table class="px-table px-info"><tbody><tr><td>언어</td><td>영문판</td></tr><tr><td>카드 번호</td><td>${esc(c.number)}</td></tr><tr><td>희귀도</td><td>${esc(rarityLabel)}</td></tr><tr><td>확장팩</td><td>${esc(active.name)}</td></tr><tr><td>발매일</td><td>${esc(active.release||'미정')}</td></tr></tbody></table>${rarityEvidence}</section>
      </div></article></div>`,'encCardTitle');
    window.MarketReferences?.mountEnglishCard(document.getElementById('encSingleCardPrice'),{setCode:active.code,sourceId:c.sourceId,historyElement:document.getElementById('encMarketHistory')});
    document.getElementById('encSaleGroup')?.addEventListener('change',event=>{
      const chart=document.getElementById('encSaleChart'),group=groups[Number(event.target.value)];
      if(chart&&group)chart.innerHTML=historyHTML(group);
    });
  }
  async function share(){
    if(!active)return;const url=new URL(location.href);url.search='';url.searchParams.set('set',active.code);if(currentCard)url.searchParams.set('card',currentCard.sourceId);url.hash='cardinfo';
    try{if(navigator.share)await navigator.share({title:currentCard?name(currentCard):active.name,url:url.href});else{await navigator.clipboard.writeText(url.href);showToast('링크를 복사했습니다');}}catch(e){if(e.name!=='AbortError')showToast('링크를 복사하지 못했습니다');}
  }
  function addBoxPageJumps(list) {
    const nav = list?.querySelector('.ci-list-pages');
    if (!nav) return;
    const buttons = nav.querySelectorAll('button[data-ci-list-page]');
    if (buttons.length !== 2) return;
    const [previous, next] = buttons;
    const pageCount = Number(nav.querySelector('[role="status"]')?.textContent.match(/\/\s*(\d+)/)?.[1]);
    if (!(pageCount > 1)) return;
    previous.insertAdjacentHTML('beforebegin', `<button type="button" data-ci-list-page="1" aria-label="맨 처음 페이지" ${previous.disabled ? 'disabled' : ''}>«</button>`);
    next.insertAdjacentHTML('afterend', `<button type="button" data-ci-list-page="${pageCount}" aria-label="맨 마지막 페이지" ${next.disabled ? 'disabled' : ''}>»</button>`);
  }
  const originalRender=renderCardInfo,originalOpen=window.openSetGrid;
  renderCardInfo=function(){const onepieceFilters=document.getElementById('onepieceCategoryFilters');if(onepieceFilters)onepieceFilters.hidden=CI_TAB!=='onepiece';const list=document.getElementById('cardInfoList');if(list){list.classList.remove('enc-set-list');list.dataset.catalogLanguage=CI_TAB==='pokemon'?language:'';}if(language==='zh-CN'&&CI_TAB==='pokemon'){ensureLanguages();window.ChineseCatalog?.render();}else if(language==='en'&&CI_TAB==='pokemon')render();else{originalRender();addBoxPageJumps(list);ensureLanguages();}};
  window.openSetGrid=function(code,...args){if(code.startsWith('CN-'))return window.ChineseCatalog?.open(code,typeof args[0]==='string'?args[0]:args[1]||null);if(code.startsWith('EN-'))return open(code);request++;window.ChineseCatalog?.cancelPending?.();return originalOpen(code,...args);};
  document.addEventListener('input',e=>{if(e.target.id==='encCardSearch'){cardQuery=e.target.value;cardPage=1;setBody();}});
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-enc-language],[data-enc-set],[data-enc-page],[data-enc-card-page],[data-enc-card],[data-enc-back],[data-enc-share],[data-enc-expand],[data-enc-close],[data-enc-retry-list],[data-enc-retry-set]');if(!b||b.disabled)return;e.preventDefault();e.stopPropagation();
    if(b.dataset.encLanguage){window.flushCardInfoSearch?.({render:false});request++;language=b.dataset.encLanguage;page=1;renderCardInfo();}
    else if(b.dataset.encRetrySet)open(b.dataset.encRetrySet,false,b.dataset.encRetryCard||null);
    else if(b.hasAttribute('data-enc-retry-list'))render();
    else if(b.dataset.encSet)open(b.dataset.encSet);
    else if(b.dataset.encPage){page=Number(b.dataset.encPage);render();document.getElementById('encLanguages').scrollIntoView({block:'start'});}
    else if(b.dataset.encCardPage){cardPage=Number(b.dataset.encCardPage);setBody();document.querySelector('.enc-scroll').scrollTop=0;}
    else if(b.dataset.encCard)detail(b.dataset.encCard);
    else if(b.hasAttribute('data-enc-back'))setModal(true);
    else if(b.hasAttribute('data-enc-share'))share();
    else if(b.hasAttribute('data-enc-expand')){const on=document.getElementById('anyModal').classList.toggle('ci-expanded');b.setAttribute('aria-pressed',String(on));}
    else if(b.hasAttribute('data-enc-close')){request++;closeAnyModal();}
  },true);
  ensureLanguages();
  if(typeof CI_TAB!=='undefined'&&inCardInfo())renderCardInfo();
  const initialQuery=new URLSearchParams(initialRoute.search),initialCode=initialQuery.get('set');
  if(initialCode?.startsWith('EN-')&&initialCurrent())void ensureData().then(()=>{
    if(!initialCurrent())return;language='en';CI_TAB='pokemon';renderCardInfo();open(initialCode,false,initialQuery.get('card'));
  }).catch(()=>{if(initialCurrent()){language='en';ensureLanguages();listError(document.getElementById('cardInfoList'),initialCode,initialQuery.get('card'));}});
  window.addEventListener?.('tcg:fx-updated',()=>{const modal=document.getElementById('anyModal');if(typeof CI_TAB!=='undefined'&&CI_TAB==='pokemon'&&language==='en'&&modal?.classList.contains('open')&&modal.querySelector('.enc-scroll,.enc-detail-scroll')){if(currentCard)detail(currentCard.sourceId);else setBody();}});
  window.EnglishCatalog={art,quote,open,name,dailySales,historyHTML,setImage,imageSources,trustedSetImage,advanceSetImage,ensureData,ensureImages,cancelPending(){request++;}};
})();
