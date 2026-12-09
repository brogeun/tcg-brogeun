/* Only the two audited 30th-anniversary Japanese sets use this snapshot. */
(() => {
  let snapshot=null, pending=null;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  async function load() {
    if(snapshot)return snapshot;
    if(!pending)pending=(async()=>{
      try{
        const read=async name=>{
          try{
            const r=await fetch('/data/'+name+'.json?t='+Math.floor(Date.now()/3600000),{signal:AbortSignal.timeout(15000)});
            if(!r.ok)return null;
            const d=await r.json();return d.schemaVersion===1&&d.products?d:null;
          }catch{return null;}
        };
        const [anniversary,futuristic]=await Promise.all([read('anniversary-market'),read('futuristic-market')]);
        if(!anniversary&&!futuristic)return null;
        snapshot={schemaVersion:1,products:{...(anniversary?.products||{}),...(futuristic?.products||{})}};
        return snapshot;
      }catch{return null;}
      finally{pending=null;}
    })();
    return pending;
  }
  const product=id=>snapshot?.products?.[String(id)] || null;
  const gradeQuote=(id,key)=>{
    const p=product(id),g=p?.grades?.find(g=>g.key===key);
    return Number.isSafeInteger(g?.lowestAsk)&&g.lowestAsk>0?{value:g.lowestAsk,currency:'JPY',source:'일본 스니덩 판매가 · 수집 시점'}:null;
  };
  const quote=p=>{const known=product(p?.id);return known?gradeQuote(p.id,known.kind==='box'?'box':'raw'):null;};
  function products(){
    return Object.values(snapshot?.products || {}).map(p=>{
      const q=gradeQuote(p.id,p.kind==='box'?'box':'raw');
      return {...p,url:p.sourceUrl,image:p.thumbnailUrl,lastPrice:q?.value??null,minPrice:q?.value??null,
        nameLower:p.name.toLowerCase(),_productKind:p.kind,_brand:'pokemon',_grade:p.kind==='card'?'raw':undefined};
    });
  }
  const rawLabel=p=>p?.packaging==='sealed'?'미개봉 · 1팩':p?.packaging==='opened'?'A급 · 개봉':'A급(미개봉)';
  const packagingVariants=p=>p?.setCode==='FURBOX'&&p.number
    ? Object.values(snapshot?.products || {}).filter(row=>row.kind==='card'&&row.setCode===p.setCode&&row.number===p.number&&['opened','sealed'].includes(row.packaging)) : [];
  function renderVariants(p) {
    const rows=packagingVariants(p);
    if(rows.length!==2||new Set(rows.map(row=>row.packaging)).size!==2)return '';
    return `<div role="group" aria-label="카드 포장 상태" style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap">${rows.map(row=>`<button type="button" class="btn" data-am-variant="${esc(row.id)}" aria-pressed="${row.id===p.id}" style="flex:1;min-width:120px;white-space:normal;${row.id===p.id?'border-color:#06bfc4;background:#e6fafa;':''}">${row.packaging==='opened'?'개봉 카드 · 등급별 시세':'미개봉 · 1팩 시세'}</button>`).join('')}</div>`;
  }
  function renderSales(p) {
    if(!p.sales)return '';
    const trades=p.sales.trades || [];
    const date=v=>esc(v).replace(/秒前/g,'초 전').replace(/分前/g,'분 전').replace(/時間前/g,'시간 전').replace(/日前/g,'일 전');
    const size=v=>esc(v).replace(/パック/g,'팩').replace(/枚/g,'장');
    return `<section class="am-sales" aria-label="실제 거래 내역" style="margin-top:18px">
      <h4 style="margin:0 0 8px">최근 실제 거래 내역 · ${esc(p.packaging==='sealed'?'미개봉':'개봉')}</h4>
      <p style="font-size:12px;color:#888">공개 거래 ${trades.length}건 · 거래금액 JPY · 상대 시간은 위 수집 시점 기준입니다. 거래금액은 표시된 수량의 총액이며 수량 미표시 거래는 장당 가격으로 환산하지 않습니다.</p>
      <div style="max-height:300px;overflow:auto" tabindex="0" aria-label="거래 내역 스크롤"><table class="slide-grade-table px-table" style="width:100%;font-size:12px"><thead><tr><th>거래 시점</th><th>상태·수량</th><th>거래금액</th></tr></thead><tbody>
      ${trades.map(t=>`<tr><td>${date(t.date)}</td><td>${esc(t.condition || (t.label==='中古'?'중고':'미개봉'))}${t.size?' · '+size(t.size):''}</td><td>¥${Number(t.price).toLocaleString('ko-KR')}</td></tr>`).join('')}
      </tbody></table></div>
      ${trades.length?'':'<p>수집 시점에 공개된 거래 기록이 없습니다.</p>'}
      <a href="${esc(p.sales.sourceUrl)}" target="_blank" rel="noopener noreferrer" style="font-size:12px">SNKRDUNK 거래 내역 ↗</a>
    </section>`;
  }
  // Supplement the shared detail, never create a second product/image layout.
  function renderSupplement(p) {
    if(!p)return '';
    const yen=v=>Number.isSafeInteger(v)&&v>0?'¥'+v.toLocaleString('ko-KR'):'출품 없음';
    const won=v=>Number.isSafeInteger(v)&&v>0?fmtKrw(v,'JPY'):'—';
    const stamp=new Date(p.fetchedAt);
    const stale=!Number.isFinite(stamp.getTime())||Date.now()-stamp.getTime()>48*3600000;
    return `<div class="am-market-note">
      ${renderVariants(p)}
      ${/2 Piece Set/i.test(p.name)?'<p style="color:#a16207">2장 묶음 상품 가격입니다. 개별 카드 1장 가격이 아닙니다.</p>':''}
      <p style="font-size:12px;color:#888">${stale?'갱신 지연 · 마지막 수집':'수집'} ${Number.isFinite(stamp.getTime())?stamp.toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'확인 필요'} KST</p>
      <details><summary style="cursor:pointer;font-size:12px">전체 등급 · 엔화 가격 보기</summary>
      <table class="slide-grade-table px-table"><thead><tr><th>등급</th><th>엔화</th><th>원화</th></tr></thead><tbody>
      ${p.grades.map(g=>`<tr><td>${esc(g.label)}</td><td>${yen(g.lowestAsk)}</td><td>${won(g.lowestAsk)}</td></tr>`).join('')}</tbody></table></details>
      <p style="font-size:12px;color:#888">등급별 판매 등록가입니다. 배송비·수수료는 포함하지 않으며, 원화는 사이트 공통 환율로 환산합니다.</p>${renderSales(p)}</div>`;
  }
  let request=0;
  document.addEventListener('click',async event=>{
    const variant=event.target.closest('[data-am-variant]');
    if(variant){
      event.preventDefault();event.stopImmediatePropagation();
      if(product(variant.dataset.amVariant))await window.openSlidePanel(variant.dataset.amVariant);
      return;
    }
    const item=event.target.closest('.set-card-item[data-anniversary-ids]');
    if(!item)return;
    event.preventDefault();event.stopImmediatePropagation();
    const token=++request;
    let ids=[];try{ids=JSON.parse(item.dataset.anniversaryIds);}catch{}
    await load();
    if(typeof FX_READY!=='undefined')await FX_READY;
    if(token!==request||!item.isConnected)return;
    const rows=ids.map(product).filter(Boolean);
    const name=item.dataset.cardName || '';
    window.recordSetCard?.(item);
    closeAnyModal();
    // The two packaging offers describe the same printed card. Open the card
    // detail immediately; keep the sealed pack available inside that detail.
    const opened=rows.find(p=>p.packaging==='opened');
    if(opened&&rows.length===2&&packagingVariants(opened).length===2&&rows.every(p=>p.setCode===opened.setCode&&p.number===opened.number)&&new Set(rows.map(p=>p.packaging)).size===2){
      await window.openSlidePanel(String(opened.id));return;
    }
    if(rows.length===1){await window.openSlidePanel(String(rows[0].id));return;}
    openAnyModal(`<div class="modal-head"><h3>카드 상품 선택</h3><button class="modal-close" aria-label="닫기" onclick="if (!backFromSetView()) closeAnyModal()">✕</button></div>
      <div class="modal-body" data-set-history-detail style="padding:20px;text-align:center">
        <button class="btn" onclick="if (!backFromSetView()) reopenLastSet()" style="margin-bottom:16px">← 수록 카드로</button>
        ${rows.length>1?`<p>같은 번호의 상품입니다. 이미지와 버전을 확인해 선택해 주세요.</p><div id="amChoices">${rows.map(p=>`<button class="btn" data-am-id="${esc(p.id)}" style="white-space:normal;margin:4px">${p.packaging?`<strong>${esc(p.packaging==='sealed'?'미개봉 · 1팩':'개봉 · 등급별 시세')}</strong><br>`:''}${esc(p.name)}</button>`).join('')}</div>`:''}
        <div id="amContent">${rows.length?'상품을 선택해 주세요.':`<h3>${esc(name)}</h3><p>번호·버전이 일치하는 스니덩 상품 연결을 확인 중입니다.</p><p style="font-size:12px;color:#888">거래가 없다는 뜻은 아닙니다. 확인되지 않은 다른 카드의 가격은 표시하지 않습니다.</p>`}</div>
      </div>`);
    document.querySelectorAll('[data-am-id]').forEach(btn=>btn.onclick=()=>window.openSetCardOffer(btn.dataset.amId));
  },true);
  window.AnniversaryMarket={load,product,products,quote,gradeQuote,renderSupplement,rawLabel};
})();
