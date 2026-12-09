/* Source references keep currency, printing and price kind independent. */
(() => {
  'use strict';
  const VERSION='20261210-market-scope',cache=new Map(),PAGE_SIZE=12;
  const GAMES={pokemon:'포켓몬',onepiece:'원피스',weiss_schwarz:'바이스슈발츠',union_arena:'유니온아레나',dragon_ball_fusion_world:'드래곤볼 퓨전월드',yugioh:'유희왕',digimon:'디지몬',chiikawa:'치이카와',nivelarena:'니벨아레나'};
  const aliases={weiss:'weiss_schwarz',unionarena:'union_arena',dragonball:'dragon_ball_fusion_world','weiss-schwarz':'weiss_schwarz','union-arena':'union_arena'};
  const gameKey=value=>aliases[value]||value||'';
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const norm=value=>String(value??'').normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,'');
  const queryMatches=(text,query)=>{const clean=value=>norm(value).replace(/[\/_-]/g,'');const haystack=clean(text);return String(query??'').normalize('NFKC').trim().split(/\s+/).every(token=>haystack.includes(clean(token)));};
  const amount=(value,currency='USD')=>typeof value==='number'&&Number.isFinite(value)&&value>0?new Intl.NumberFormat(currency==='JPY'?'ja-JP':'en-US',{style:'currency',currency,maximumFractionDigits:currency==='JPY'?0:2}).format(value):'—';
  const timestamp=value=>{const date=new Date(value);return value&&!Number.isNaN(date.valueOf())?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(date):'미확인';};
  function safeUrl(value,hosts){try{const url=new URL(value);return url.protocol==='https:'&&(!hosts||hosts.some(host=>url.hostname===host||url.hostname.endsWith('.'+host)))?url.href:'';}catch{return '';}}
  const link=(value,label,hosts)=>{const url=safeUrl(value,hosts);return url?`<a class="mr-source-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} <span aria-hidden="true">↗</span></a>`:'';};
  const tag=(label,cls='')=>`<span class="mr-tag ${cls}">${esc(label)}</span>`;
  const art=value=>{const url=safeUrl(value);return url?`<img class="mr-item-art" src="${esc(url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`:'';};
  function sourceLinks(product={}){
    if(!product||product.kind==='box'||product._productKind==='box')return '';
    const brandAliases={pokemon:'pokemon','pokemon-card':'pokemon','pokemon-card-game':'pokemon',onepiece:'onepiece','onepiece-card':'onepiece','one-piece-card-game':'onepiece',weiss_schwarz:'weiss_schwarz','weiss-schwarz':'weiss_schwarz','weis-schwarz':'weiss_schwarz',weiss:'weiss_schwarz',union_arena:'union_arena','union-arena':'union_arena',unionarena:'union_arena',dragon_ball_fusion_world:'dragon_ball_fusion_world','dragon-ball-super-card-game':'dragon_ball_fusion_world',yugioh:'yugioh','yu-gi-oh':'yugioh',digimon:'digimon',digimoncard:'digimon'};
    const game=[product._brand,product.brand,product.game].map(value=>brandAliases[String(value||'').trim().toLowerCase()]).find(Boolean);
    let fullNumber=[product.fullCardNumber,product.cardNumber,product.card_number,product.number].find(value=>typeof value==='string'&&value.trim());
    if(!fullNumber){const printed=[...String(product.originalName||product.name||'').matchAll(/\[([^\]]+)\]/g)].map(match=>match[1].trim());fullNumber=printed.find(value=>/^[A-Za-z0-9][A-Za-z0-9/_.+☆★ -]*$/.test(value)&&/\d/.test(value)&&(/[/-]/.test(value)||/^\d{1,4}$/.test(value)));}
    if(!fullNumber){for(const value of [product.code,product.productNumber]){if(typeof value!=='string')continue;const candidate=value.trim().replace(/^(?:(?:pkmn|opc|ws)-tcg-|UATCG-|OPTCG-|DBSCG-|DBFW-|YGO-|DCG-|DIGIMON-)/i,'');if(/^[A-Za-z0-9][A-Za-z0-9/_.+☆★ -]*$/.test(candidate)&&/\d/.test(candidate.split(/[-/]/).at(-1))){fullNumber=candidate;break;}}}
    const anchor=(source,label,sourceName)=>{const url=new URL('https://tcghub.kr/market-references');url.searchParams.set('source',source);if(game)url.searchParams.set('game',game);if(fullNumber)url.searchParams.set('q',fullNumber.trim());return `<a class="px-btn mr-reference-link" href="${esc(url.pathname+url.search)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(sourceName+' · '+label)}">${esc(label)} <span aria-hidden="true">↗</span></a>`;};
    return (['pokemon','onepiece','weiss_schwarz','union_arena','digimon'].includes(game)?anchor('yuyu','미감정 판매가 참고','유유테이')+' ':'')+anchor('mercari','참고 매물','메루카리');
  }
  async function json(path){
    if(!/^\/data\/[A-Za-z0-9/_.-]+\.json$/.test(path)||path.split('/').some(part=>part==='.'||part==='..'))throw Error('Invalid source path');
    if(!cache.has(path))cache.set(path,fetch(path+'?v='+VERSION,{cache:'no-cache'}).then(async response=>{if(!response.ok)throw Error('Source unavailable');const data=await response.json();if(!data||typeof data!=='object')throw Error('Invalid source');return data;}).catch(error=>{cache.delete(path);throw error;}));
    return cache.get(path);
  }
  async function loadSnapshot(path,{isCurrent=()=>true}={}){
    const base=await json(path),paths=base.shards||[],parts=new Array(paths.length);let cursor=0;
    if(!isCurrent())throw Error('Source request superseded');
    async function worker(){while(cursor<paths.length&&isCurrent()){const index=cursor++,shard=await json(paths[index]);if(shard.source!==base.source||shard.brand!==base.brand||shard.kind!==base.kind)throw Error('Wrong source shard');parts[index]=shard.products||[];}}
    await Promise.all(Array.from({length:Math.min(4,paths.length)},worker));
    if(!isCurrent())throw Error('Source request superseded');
    const products=[...(base.products||[])],seen=new Set(products.map(item=>String(item.id)));
    for(const rows of parts){for(const product of rows){const id=String(product.id);if(!seen.has(id)){seen.add(id);products.push(product);}}}
    if(base.totalCount!=null&&products.length!==base.totalCount)throw Error('Incomplete source snapshot');
    return {...base,products};
  }

  const sourceTime=(record,fallback)=>record?.sourceAsOf||record?.fetchedAt||record?.observedAt||fallback;
  const printingNames={Normal:'일반 · Normal',Foil:'포일 · Foil',Holofoil:'홀로 · Holofoil','Reverse Holofoil':'리버스 홀로 · Reverse Holofoil','1st Edition Holofoil':'초판 홀로 · 1st Edition Holofoil','1st Edition Normal':'초판 일반 · 1st Edition Normal'};
  function printingHTML(printings){
    const rows=Object.entries(printings||{});
    if(!rows.length)return '<p class="mr-meta">확인된 판본별 가격이 없습니다.</p>';
    return `<div class="mr-printings">${rows.map(([printing,price])=>`<div class="mr-printing"><span class="mr-printing-name">${esc(printingNames[printing]||printing)}</span><div class="mr-price"><small>Market Price · 추정 참고가</small>${amount(price.marketPrice,price.currency||'USD')}</div><div class="mr-asks"><span>최저 호가<b>${amount(price.lowPrice,price.currency||'USD')}</b></span><span>호가 중간값<b>${amount(price.midPrice,price.currency||'USD')}</b></span><span>최고 호가<b>${amount(price.highPrice,price.currency||'USD')}</b></span></div></div>`).join('')}</div>`;
  }
  function usItem(record,set,asOf,sealed=false){
    return `<article class="mr-item"><div class="mr-item-head"><div class="mr-item-title"><div class="mr-badges">${tag(sealed?'밀봉상품':'영문판 · 미감정')}${tag('TCGplayer')}</div><h3>${esc(record.name||record.number||'상품')}</h3><p class="mr-meta">${esc(set.name||set.code||'')}${record.number?' · '+esc(record.number):''}</p></div>${link(record.sourceUrl,'TCGplayer 원문',['tcgplayer.com'])}</div>${printingHTML(record.printings)}<p class="mr-meta" style="margin-top:12px">가격 기준 ${esc(timestamp(sourceTime(record,asOf)))} · USD${sealed?'':' · 미감정 상품 집계'}${set.status==='stale'?' · 이전 확인 가격, 갱신 지연':''}</p></article>`;
  }
  function stockLabel(record){return ({in_stock:typeof record.stock==='number'?`재고 ${record.stock}개`:'재고 있음',out_of_stock:'품절',in_stock_quantity_unknown:'재고 있음 · 수량 미확인',unknown:'재고 미확인'})[record.stockState]||'재고 미확인';}
  function yuyuRefreshDelayed(manifest){const games=manifest.games||[];return manifest.lastRun?.outcome==='blocked'||(!manifest.lastRun&&Number(manifest.requestsThisRun)>0&&games.length>0&&games.every(game=>game.coverage?.recordsFetchedThisRun===0)&&games.some(game=>game.coverage?.failedSets>0));}
  function yuyuRefreshNote(manifest,game){
    if(!yuyuRefreshDelayed(manifest))return '';
    const receipt=manifest.lastImport, observations=receipt?.games?.[game]?.observationsApplied;
    if(receipt?.outcome!=='imported'||!Number.isInteger(observations)||observations<1||!receipt.importedAt)return ' · 갱신 지연 · 이전 확인 가격 유지';
    const status=manifest.lastRun?.httpStatus===403?' (HTTP 403)':'';
    return ` · 직접 수집 지연${status} · 이 게임의 판매가 확인 ${observations.toLocaleString('ko-KR')}건 반영 (${timestamp(receipt.importedAt)})`;
  }
  function yuyuRows(data){
    if(Array.isArray(data.records))return data.records;
    return (data.rows||[]).map(row=>{const record=Object.fromEntries((data.columns||[]).map((column,index)=>[column,row[index]]));return {...record,id:`yuyutei:${data.sourceGame}:${record.sourceSetCode}:${record.sourceProductId}`,game:data.game,language:'ja',variant:[record.rarity,record.name].filter(Boolean).join(' '),sourceUrl:`https://yuyu-tei.jp/sell/${data.sourceGame}/card/${record.sourceSetCode}/${record.sourceProductId}`,currency:'JPY',priceKind:'asking'};});
  }
  function yuyuItem(record,asOf){
    const inStock=['in_stock','in_stock_quantity_unknown'].includes(record.stockState),history=(record.history||[]).slice(-5).reverse();
    return `<article class="mr-item" data-reference-id="${esc(record.id)}"><div class="mr-item-head">${art(record.image)}<div class="mr-item-title"><div class="mr-badges">${tag(GAMES[gameKey(record.game)]||record.game)}${tag(record.rarity||'일본어판')}${tag(stockLabel(record),inStock?'mr-positive':record.stockState==='out_of_stock'?'mr-muted':'')}</div><h3>${esc(record.name||record.variant||record.cardNumber)}</h3><p class="mr-meta">${esc(record.cardNumber||record.setCode||'')}${record.variant&&record.variant!==record.name?' · '+esc(record.variant):''}</p></div>${link(record.sourceUrl,'판매점 원문',['yuyu-tei.jp'])}</div><div class="mr-item-bottom"><p class="mr-meta">유유테이 · 판매점 호가<br>확인 ${esc(timestamp(sourceTime(record,asOf)))}</p><div class="mr-price"><small>${record.stockState==='out_of_stock'?'품절 상품의 표시 가격':'표시 판매가 · JPY'}</small>${amount(record.price,record.currency||'JPY')}</div></div>${history.length>1?`<details class="mr-history"><summary>최근 확인 기록</summary><table><thead><tr><th>확인일</th><th>판매가</th><th>재고</th></tr></thead><tbody>${history.map(item=>`<tr><td>${esc(item.date||timestamp(item.sourceAsOf))}</td><td>${amount(item.price,record.currency||'JPY')}</td><td>${esc(stockLabel(item))}</td></tr>`).join('')}</tbody></table></details>`:''}</article>`;
  }
  function mercariItem(record,asOf){
    const exact=record.verification==='verified_exact',status=({active:'판매중 확인',sold:'판매완료 확인',unknown:'판매 상태 미확인'})[record.saleStatus]||'판매 상태 미확인';
    return `<article class="mr-item" data-reference-id="${esc(record.id)}"><div class="mr-item-head">${art(record.imageUrl)}<div class="mr-item-title"><div class="mr-badges">${tag(exact?'상품 확인':'참고 매물 · 상품 미확인',exact?'mr-positive':'mr-candidate')}${tag(status,record.saleStatus==='unknown'?'mr-candidate':'')}${record.identity?.language?tag(({en:'영문판',ja:'일본어판',ko:'한국어판'})[record.identity.language]||record.identity.language):''}</div><h3>${esc(record.title||'원문 상품 확인 필요')}</h3><p class="mr-meta">${esc((record.matchHints?.cardNumbers||[]).join(' · '))}</p></div>${link(record.sourceUrl,'메루카리 원문',['mercari.com'])}</div><div class="mr-item-bottom"><p class="mr-meta">${record.valuationEligible?'확인된 참고 상품':'자동 평가액 제외'}<br>확인 ${esc(timestamp(record.observedAt||record.lastSuccessfulAt))}${record.fetchStatus==='error'||record.stale?' · 이전 확인 정보, 갱신 지연':''}</p><div class="mr-price"><small>매물 표시 가격 · ${esc(record.price?.currency||'JPY')}</small>${amount(record.price?.amount,record.price?.currency||'JPY')}</div></div></article>`;
  }
  async function usSet(code){const manifest=await json('/data/us-market.json');const set=manifest.sets?.find(item=>item.code===code);if(!set)return {manifest,set:null,data:null};const data=await json(set.file||`/data/us-market/${code}.json`);if(data.setCode!==code)throw Error('Wrong set');return {manifest,set,data};}
  const wonText=won=>'₩'+Math.floor(won).toLocaleString('ko-KR');
  function marketHistoryPoints(days, points, fx) {
    const rows=[];
    let previous=-1;
    for(const [start,cents,end=start] of points){
      if(!Number.isInteger(start)||!Number.isInteger(end)||start<=previous||start>end||end>=days.length||!Number.isSafeInteger(cents)||cents<=0)return [];
      const won=fx.convert(cents/100,'USD');
      if(!Number.isFinite(won)||won<=0)return [];
      for(let i=start;i<=end;i++)rows.push([days[i],won]);
      previous=end;
    }
    return rows;
  }
  function marketHistoryChart(rows){
    const values=rows.map(row=>row[1]),min=Math.min(...values),max=Math.max(...values);
    const first=Date.parse(rows[0][0]),duration=Date.parse(rows.at(-1)[0])-first;
    const points=rows.map(([date,won])=>[duration?30+(Date.parse(date)-first)/duration*500:280,max===min?60:100-(won-min)/(max-min)*80,date,won]);
    return `<p class="px-chart-note">${rows[0][0]}${rows.length>1?' ~ '+rows.at(-1)[0]:''} · ${rows.length}회 관측 · 최저 ${wonText(min)} · 최고 ${wonText(max)}</p>
      <svg viewBox="0 0 560 120" role="img" aria-label="TCGplayer 싱글카드 참고가 원화 추이">
      <path d="M30 20H530M30 100H530" fill="none" stroke="#deddda"/>
      <polyline points="${points.map(row=>row.slice(0,2).join(',')).join(' ')}" stroke="#087d7d" stroke-width="2" fill="none"/>
      ${points.map(([x,y,date,won])=>`<circle cx="${x}" cy="${y}" r="3" fill="#087d7d"><title>${date} · ${wonText(won)}</title></circle>`).join('')}</svg>`;
  }
  async function mountUSHistory(element,card,fx){
    const pid=String(card.productId);
    if(!element||!/^\d{1,12}$/.test(pid))return;
    const bucket=Number(pid.slice(-8))%32;
    try{
      const source=await json(`/data/us-market/history/${String(bucket).padStart(2,'0')}.json`);
      if(!element.isConnected||source.schemaVersion!==1||source.bucket!==bucket||source.source!=='TCGCSV'||source.upstreamMarket!=='TCGplayer'||source.currency!=='USD'||source.priceKind!=='ungraded_market_estimate_history')return;
      if(!Array.isArray(source.days)||source.days.length>60||source.days.some((day,i)=>!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||(i>0&&day<=source.days[i-1])))return;
      const series=Object.entries(source.products?.[pid]||{}).filter(([,points])=>Array.isArray(points))
        .map(([printing,points])=>[printing,marketHistoryPoints(source.days,points,fx)]).filter(([,rows])=>rows.length);
      if(!series.length)return;
      const label=printing=>printingNames[printing]?.split(' · ')[0]||printing;
      element.innerHTML=`<div class="px-section-head"><h2>싱글카드 참고가 추이</h2></div>
        ${series.length>1?`<label class="enc-sale-filter">판본 <select>${series.map(([printing],i)=>`<option value="${i}">${esc(label(printing))}</option>`).join('')}</select></label>`:`<p class="px-chart-note">${esc(label(series[0][0]))}</p>`}
        <div class="px-chart">${marketHistoryChart(series[0][1])}</div>
        <p class="px-chart-note">TCGplayer Market Price · UTC 날짜 · 환율 기준 ${esc(fx.getState().date||'—')}</p>`;
      element.querySelector('select')?.addEventListener('change',event=>{
        const selected=series[Number(event.target.value)];
        if(selected)element.querySelector('.px-chart').innerHTML=marketHistoryChart(selected[1]);
      });
      element.hidden=false;
    }catch{
      // History is optional and leaves current prices usable during a missing snapshot.
    }
  }
  async function mountEnglishCard(element,options){
    if(!element)return;
    try{
      const {manifest,set,data}=await usSet(options.setCode);
      if(!element.isConnected)return;
      const card=data?.cards?.[String(options.sourceId)];
      const prices=Object.entries(card?.printings||{}).filter(([,price])=>
        price?.currency==='USD'&&price.priceKind==='market_estimate'&&Number.isFinite(price.marketPrice)&&price.marketPrice>0);
      if(!prices.length)return;
      const fx=window.TCGFX;
      if (fx?.ready&&!fx.getState?.().available)await fx.ready;
      if(!element.isConnected)return;
      if(!fx?.getState?.().available){element.textContent='환율 확인 중';return;}
      const converted=prices.map(([printing,price])=>[printing,fx.convert(price.marketPrice,'USD')])
        .filter(([,won])=>Number.isFinite(won)&&won>0);
      if(!converted.length)return;
      const values=converted.map(([printing,won])=>
        `${wonText(won)} <small>${esc(printingNames[printing]?.split(' · ')[0]||printing)}</small>`);
      const date=timestamp(sourceTime(card,data.sourceAsOf||manifest.sourceAsOf));
      const source=link(card.sourceUrl,'TCGplayer 참고가',['tcgplayer.com'])||'TCGplayer 참고가';
      element.innerHTML=`${values.join('<br>')}<br><small>${source} · ${esc(date)}${set.status==='stale'?' · 갱신 지연':''}</small>`;
      await mountUSHistory(options.historyElement,card,fx);
    }catch{
      // Leave the price tile as rendered when a provider snapshot is unavailable.
    }
  }
  async function mountEnglishSet(element,options){
    if(!element)return;
    try{const {manifest,set,data}=await usSet(options.setCode);if(!element.isConnected)return;const sealed=data?.sealed||[];element.innerHTML=`<details><summary>미국 시장 · 밀봉상품 참고가 ${sealed.length?'('+sealed.length+'종)':''}</summary><div class="mr-source-note">${data?.sharedPackage?.scope==='shared-trainer-kit-package'&&data.sharedPackage.memberCodes?.includes(options.setCode)?'두 하프덱이 함께 들어 있는 전체 트레이너 키트의 참고가입니다.':'밀봉상품의 구성과 수량은 원문에서 확인하세요.'} 싱글 카드와 별도 가격입니다.</div>${sealed.length?sealed.map(item=>usItem(item,set,data.sourceAsOf||manifest.sourceAsOf,true)).join(''):'<p class="mr-meta">이 세트에 연결된 밀봉상품 가격이 아직 없습니다.</p>'}<p class="mr-meta"><a href="/market-references?source=us&set=${encodeURIComponent(options.setCode)}">해외 시세 더 보기 ↗</a></p></details>`;}catch{if(element.isConnected)element.innerHTML='<p class="mr-meta"><a href="/market-references">해외 시세 보기 ↗</a></p>';}
  }
  const notes={us:['TCGplayer · 미국 시장 참고가','Market Price는 미감정 상품의 시장 추정가입니다. 최저·중간·최고 호가는 별도 표시하며, 판본마다 나누어 보여드려요.'],yuyu:['유유테이 · 일본 판매점 가격','판매점에서 표시한 판매가와 재고입니다. 같은 카드 번호라도 일러스트·사인·레어도가 다른 상품은 따로 표시해요.'],mercari:['메루카리 · 참고 매물','확인된 상품 링크를 모았습니다. 상태·판본을 확인하지 못한 매물은 참고용으로 표시하고 자동 평가액에 포함하지 않아요.'],snkr:['스니덩크 · 등록 상품 참고가','상품별 가격과 거래통화를 표시합니다. 카드 상태·수량·판매 조건은 원문에서 확인하세요.']};
  function initPage(){
    const root=document.getElementById('marketReferences');if(!root)return;
    const el=id=>document.getElementById(id),query=new URLSearchParams(location.search),state={source:Object.hasOwn(notes,query.get('source'))?query.get('source'):'us',game:gameKey(query.get('game'))||'pokemon',set:query.get('set')||'',kind:'cards',query:query.get('q')||'',snkrFull:!!query.get('q'),yuyuAll:!!query.get('q')&&!query.get('set'),page:1,rows:[],manifest:null,shard:null,token:0};
    el('mrQuery').value=state.query;
    const options=(items,value)=>items.map(([key,label])=>`<option value="${esc(key)}"${key===value?' selected':''}>${esc(label)}</option>`).join('');
    function controls(){root.querySelectorAll('[data-mr-source]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mrSource===state.source)));root.querySelectorAll('[data-mr-kind]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mrKind===state.kind)));const note=notes[state.source];el('mrSourceNote').innerHTML=`<strong>${esc(note[0])}</strong>${esc(note[1])}`;root.querySelector('.mr-kind').hidden=['mercari','yuyu'].includes(state.source);el('mrSetField').hidden=['mercari','snkr'].includes(state.source);}
    function render(){
      if(state.source==='yuyu'&&state.unavailableGame){el('mrResults').innerHTML='<p class="mr-empty">해당 종목의 수집 자료가 없습니다.<br>다른 종목이나 출처를 선택해 주세요.</p>';el('mrPages').innerHTML='';return;}
      const q=norm(state.query),rows=state.rows.filter(row=>{if(state.set&&state.source==='yuyu'&&(row.sourceSetCode||row.setCode)!==state.set)return false;if(state.source==='mercari'&&state.game&&gameKey(row.identity?.game||row.matchHints?.game)!==state.game)return false;return !q||queryMatches([row.name,row.title,row.number,row.cardNumber,row.variant,row.setCode,row._setName,(row.matchHints?.cardNumbers||[]).join(' ')].join(' '),state.query);});
      const pages=Math.max(1,Math.ceil(rows.length/PAGE_SIZE));state.page=Math.min(state.page,pages);const shown=rows.slice((state.page-1)*PAGE_SIZE,state.page*PAGE_SIZE);el('mrResults').classList.toggle('mr-grid',state.source==='yuyu'||state.source==='mercari');
      el('mrResults').innerHTML=shown.map(record=>state.source==='us'?usItem(record,state.shard?._set||{},state.shard?.sourceAsOf||state.manifest?.sourceAsOf,state.kind==='sealed'):state.source==='yuyu'?yuyuItem(record,state.manifest?.sourceAsOf):state.source==='mercari'?mercariItem(record,state.manifest?.updatedAt):snkrItem(record,state.manifest?.fetchedAt)).join('')||`<p class="mr-empty">${q?'검색한 이름·번호와 일치하는 상품이 없습니다.':'아직 확인된 가격 정보가 없습니다.'}${state.source==='mercari'?'<br>원문 링크에서 직접 상품과 판매 상태를 확인해 주세요.':''}</p>`;
      if(state.source==='mercari')el('mrResults').innerHTML+=`<p class="mr-empty">새 매물은 원문에서 검색할 수 있어요.<br>${link('https://jp.mercari.com/search?keyword='+encodeURIComponent(state.query||GAMES[state.game]||'トレカ'),'메루카리에서 검색',['mercari.com'])}</p>`;
      el('mrPages').innerHTML=pages>1?`<button type="button" data-mr-page="${state.page-1}"${state.page===1?' disabled':''}>이전</button><span>${state.page} / ${pages} · ${rows.length.toLocaleString()}개</span><button type="button" data-mr-page="${state.page+1}"${state.page===pages?' disabled':''}>다음</button>`:'';
    }
    async function load(){
      const token=++state.token;state.rows=[];state.unavailableGame=false;controls();el('mrResults').innerHTML='<p class="mr-empty" role="status">가격 정보를 불러오는 중이에요.</p>';el('mrPages').innerHTML='';el('mrCoverage').textContent='';
      try{
        if(state.source==='us'){
          const manifest=await json('/data/us-market.json');if(token!==state.token)return;state.manifest=manifest;
          const allSets=manifest.sets||[], games=[['pokemon','포켓몬 · 영문판']];
          if(allSets.some(set=>set.brand==='riftbound'))games.push(['riftbound','리프트바운드 · 영문판']);
          const selected=allSets.find(set=>set.code===state.set);
          if(selected)state.game=selected.brand||'pokemon';
          if(!games.some(([id])=>id===state.game))state.game='pokemon';
          el('mrGame').innerHTML=options(games,state.game);
          const sets=allSets.filter(set=>(set.brand||'pokemon')===state.game);
          if(!sets.some(set=>set.code===state.set))state.set=(sets.find(set=>set.matchedCount>0)||sets[0])?.code||'';
          el('mrSet').innerHTML=options(sets.map(set=>[set.code,`${set.name} · ${set.code.replace(/^(?:RB-)?EN-/,'')}`]),state.set);
          el('mrSet').disabled=!sets.length;
          if(!state.set){state.rows=[];state.shard=null;}else{const set=sets.find(item=>item.code===state.set),data=await json(set.file||`/data/us-market/${state.set}.json`);if(token!==state.token)return;if(data.setCode!==state.set)throw Error('Wrong set');state.shard={...data,_set:set};state.rows=(state.kind==='sealed'?data.sealed||[]:Object.entries(data.cards||{}).map(([id,card])=>({...card,_sourceId:id}))).map(row=>({...row,_setName:set.name}));}el('mrCoverage').textContent=`${state.rows.length.toLocaleString()}개 상품 · 기준 ${timestamp(state.shard?.sourceAsOf||manifest.sourceAsOf)}`;
        }else if(state.source==='yuyu'){
          const manifest=await json('/data/yuyutei-market.json');if(token!==state.token)return;state.manifest=manifest;const games=manifest.games||[],gameOptions=games.map(game=>[gameKey(game.game),GAMES[gameKey(game.game)]||game.label||game.game]);
          if(!games.some(game=>gameKey(game.game)===state.game)){state.unavailableGame=true;el('mrGame').innerHTML=options([[state.game,(GAMES[state.game]||'선택한 종목')+' · 수집 자료 없음'],...gameOptions],state.game);el('mrSet').innerHTML=options([['','수집 자료 없음']],'');el('mrSet').disabled=true;el('mrCoverage').textContent='해당 종목의 수집 자료가 없습니다';render();return;}
          el('mrGame').innerHTML=options(gameOptions,state.game);el('mrSet').disabled=false;const game=games.find(item=>gameKey(item.game)===state.game);const data=game?await json(game.shard||`/data/yuyutei-market/${state.game}.json`):{records:[]};if(token!==state.token)return;const compact=yuyuRows(data),sets=data.sets||[...new Set(compact.map(row=>row.sourceSetCode||row.setCode).filter(Boolean))].map(code=>({sourceSetCode:code,name:code}));
          if(!sets.some(set=>set.sourceSetCode===state.set))state.set=state.yuyuAll?'':(sets.find(set=>set.recordCount>0)||sets[0])?.sourceSetCode||'';
          el('mrSet').innerHTML=options([['','전체 세트'],...sets.map(set=>[set.sourceSetCode,set.name||set.sourceSetCode])],state.set);
          const selected=sets.find(set=>set.sourceSetCode===state.set),loadedRows=selected?.shard?(await json(selected.shard)).records||[]:compact;if(token!==state.token)return;state.rows=loadedRows;
          const setNames=new Map(sets.map(set=>[set.sourceSetCode,set.name]));state.rows=state.rows.map(row=>({...row,_setName:setNames.get(row.sourceSetCode)||''}));
          const coverage=game?.coverage||data.coverage;el('mrCoverage').textContent=`${state.rows.length.toLocaleString()}개 상품${coverage?` · ${coverage.collectedSets||0}/${coverage.discoveredSets||0}세트 확인`:''} · 기준 ${timestamp(selected?.sourceAsOf||data.sourceAsOf||game?.sourceAsOf||manifest.sourceAsOf)}${game?.status==='partial'?' · 일부 세트 확인 중':''}${yuyuRefreshNote(manifest,state.game)}`;
        }else if(state.source==='mercari'){
          const manifest=await json('/data/mercari-references.json');if(token!==state.token)return;state.manifest=manifest;state.rows=(manifest.references||[]).filter(row=>row.price?.amount>0||row.fetchStatus!=='error');const games=[...new Set(state.rows.map(row=>gameKey(row.identity?.game||row.matchHints?.game)).filter(Boolean))];if(!games.includes(state.game))state.game='';el('mrGame').innerHTML=options([['','전체 종목'],...games.map(game=>[game,GAMES[game]||game])],state.game);el('mrCoverage').textContent=`추적 매물 ${state.rows.length.toLocaleString()}개 · 확인 ${timestamp(manifest.updatedAt||manifest.generatedAt)} · 신규 매물 전체 검색 아님`;
        }else{
          const manifest=await json('/data/snkrdunk-games.json');if(token!==state.token)return;const games=manifest.games||[];if(!games.some(game=>game.id===state.game))state.game=games[0]?.id||'pokemon';el('mrGame').innerHTML=options(games.map(game=>[game.id,GAMES[game.id]||game.label||game.id]),state.game);const game=games.find(item=>item.id===state.game);const path=state.kind==='sealed'?game?.boxUrl:game?.cardUrl;if(!path)throw Error('Missing source');const base=await json(path);if(token!==state.token)return;let data=base;const total=base.totalCount??(state.kind==='sealed'?game.boxCount:game.cardCount)??base.products?.length??0;
          if(state.snkrFull&&base.shards?.length){state.manifest=base;state.rows=base.products||[];el('mrCoverage').textContent=`현재 ${state.rows.length.toLocaleString()}개 표시 · 전체 수집 목록 ${total.toLocaleString()}개 불러오는 중…`;render();data=await loadSnapshot(path,{isCurrent:()=>token===state.token});if(token!==state.token)return;}
          state.manifest=data;state.rows=data.products||[];
          if(!state.snkrFull&&base.shards?.length)el('mrCoverage').innerHTML=`${state.rows.length.toLocaleString()}개 표시 / 수집 목록 총 ${total.toLocaleString()}개 · 일부 목록에서 검색 중 <button type="button" data-mr-load-all="true">전체 목록 불러오기</button>`;
          else el('mrCoverage').textContent=`${state.rows.length.toLocaleString()}개 ${game.listingComplete?'등록':'수집'} 상품 · 가격 확인 ${timestamp(data.fetchedAt)}${game.listingComplete?'':' · 전체 상품 목록 아님'}`;
        }
        if(token===state.token)render();
      }catch{if(token===state.token){state.rows=[];el('mrCoverage').textContent='';el('mrResults').innerHTML='<p class="mr-empty">이 출처의 가격을 지금 불러올 수 없습니다.<br>다른 종목이나 출처를 선택해 주세요.</p>';}}
    }
    root.addEventListener('click',event=>{const button=event.target.closest('[data-mr-source],[data-mr-kind],[data-mr-page],[data-mr-load-all]');if(!button||button.disabled)return;if(button.dataset.mrLoadAll){state.snkrFull=true;state.page=1;load();}else if(button.dataset.mrSource){state.snkrFull=false;state.source=button.dataset.mrSource;state.set='';state.yuyuAll=!!state.query;state.page=1;load();}else if(button.dataset.mrKind){state.snkrFull=false;state.kind=button.dataset.mrKind;state.page=1;controls();load();}else{state.page=Number(button.dataset.mrPage);render();el('mrFilters').scrollIntoView({block:'start',behavior:'smooth'});}});
    el('mrGame').addEventListener('change',()=>{state.game=el('mrGame').value;state.snkrFull=false;state.set='';state.yuyuAll=!!state.query;state.page=1;state.source==='mercari'?render():load();});el('mrSet').addEventListener('change',()=>{state.set=el('mrSet').value;state.yuyuAll=!state.set;state.page=1;load();});el('mrFilters').addEventListener('submit',event=>{event.preventDefault();state.query=el('mrQuery').value;state.page=1;if(state.source==='snkr'){state.snkrFull=true;load();}else render();});let timer;el('mrQuery').addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>{state.query=el('mrQuery').value;state.page=1;render();},160);});load();
  }
  function snkrItem(record,asOf){
    const hasNormalized=typeof record.minPrice==='number'&&record.minPrice>0,hasNative=typeof record.catalogAsk?.amount==='number'&&record.catalogAsk.amount>0,currency=hasNormalized?record.currency||'USD':hasNative?record.catalogAsk.currency:record.currency||'USD',price=hasNormalized?record.minPrice:hasNative?record.catalogAsk.amount:record.lastPrice;
    const gradeRows=Object.entries(record.grades||{}).filter(([grade])=>['raw','psa10','psa9'].includes(grade));
    const grades=gradeRows.length?`<div class="mr-printings">${gradeRows.map(([grade,quote])=>`<div class="mr-printing"><span class="mr-printing-name">${({raw:'미감정',psa10:'PSA 10',psa9:'PSA 9'})[grade]}</span><div class="mr-price"><small>최저 호가 · ${esc(quote.currency||'JPY')}</small>${amount(quote.lowest_ask,quote.currency||'JPY')}</div><div class="mr-asks"><span>${quote.availability==='no-listing'?'판매등록 없음':typeof quote.active_count==='number'?`판매등록 ${quote.active_count}건`:'판매등록 수 미확인'}${quote.chart_latest_price>0?`<b>거래 차트 최근값 ${amount(quote.chart_latest_price,quote.currency||'JPY')}</b><span>${esc(timestamp(quote.chart_latest_at))}</span>`:''}</span></div></div>`).join('')}</div><p class="mr-meta" style="margin-top:10px">상태별 확인 ${esc(timestamp(record.gradeCheckedAt))}${record.gradeStatus==='previous-retained-after-error'?' · 갱신 지연, 이전 확인 정보':''}</p>`:'';
    return `<article class="mr-item"><div class="mr-item-head">${art(record.image||record.thumbnailUrl)}<div class="mr-item-title"><div class="mr-badges">${tag('스니덩크')}${tag(record.kind==='box'?'밀봉상품':'싱글 카드')}</div><h3>${esc(record.name||'등록 상품')}</h3><p class="mr-meta">${esc(record.code||record.productNumber||'')}</p></div>${link(record.url,'스니덩크 원문',['snkrdunk.com'])}</div><div class="mr-item-bottom"><p class="mr-meta">상태·수량은 원문 확인<br>상품 가격 확인 ${esc(timestamp(record.priceCheckedAt||asOf))}</p><div class="mr-price"><small>${hasNormalized||hasNative?'상태 미지정 최저 호가':'상품 표시 참고가'} · ${esc(currency)}</small>${amount(price,currency)}</div></div>${grades}</article>`;
  }

  window.MarketReferences={sourceLinks,queryMatches,mountEnglishCard,mountEnglishSet,loadSnapshot,printingHTML,usItem,yuyuRows,yuyuRefreshDelayed,yuyuItem,mercariItem,snkrItem,amount,stockLabel,safeUrl};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initPage,{once:true});else initPage();
})();
