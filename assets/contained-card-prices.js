/* Existing Japanese grids keep their official identity and use one price host. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.ContainedCardPrices=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
  'use strict';
  const tokens=new WeakMap();let overridePromise,eb05Promise,eb05CardsPromise,artworkPromise;
  const upper=value=>String(value||'').normalize('NFKC').trim().toUpperCase();
  function isBreakPrinting(card){
    return (card?.brand||card?._brand)==='pokemon'&&/BREAK\s*$/i.test(String(card?.sourceName||card?.name||'').split(/[\[(]/)[0].trim());
  }
  function targetFor(identity){
    const target={...identity,game:identity.brand,language:identity.language||'ja',grade:'raw'};
    if(identity.brand==='pokemon')target.fullNumber=String(identity.number||'').split('_')[0];
    else if(identity.brand==='onepiece'){
      const full=String(identity.fullId||'').replace(/_[^_]+$/,'');
      const number=String(identity.number||identity.baseNumber||'').split('_')[0];
      target.fullNumber=/^[A-Za-z0-9]+-\d+[A-Za-z]*$/.test(full)?full:
        /^[A-Za-z0-9]+-\d+[A-Za-z]*$/.test(number)?number:
        identity.setCode&&/^\d+$/.test(number)?identity.setCode+'-'+number.padStart(3,'0'):'';
    }
    // The reviewed numberless EB05 artwork ID encodes its exact market product.
    if(identity.brand==='onepiece'&&upper(identity.boxCode)==='EB05'){
      const don=upper(identity.fullId).match(/^EB05-DON_SNKR(\d+)$/);
      if(don){target.marketProductId=don[1];target.productNumber='OPC-TCG-EB-05-DON';}
    }
    // Official source IDs and market product IDs are separate namespaces.
    delete target.snkrdunkId;delete target.snkrProduct;delete target.marketCandidates;return target;
  }
  async function defaultProducts(){
    if(typeof loadCardProductData==='function')return await loadCardProductData();
    if(typeof loadCardSearchData!=='function')throw Error('Market catalogue unavailable');
    await loadCardSearchData();
    if(typeof _ALL_CARDS_INDEX==='undefined'||!Array.isArray(_ALL_CARDS_INDEX))throw Error('Market catalogue unavailable');
    return _ALL_CARDS_INDEX;
  }
  async function defaultSetProducts(){
    if(!eb05Promise)eb05Promise=fetch('/data/onepiece-eb05-market.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('EB05 snapshot unavailable');return r.json();}).then(d=>{if(d.code!=='EB05'||!Array.isArray(d.products))throw Error('Invalid EB05 snapshot');return d.products;}).catch(e=>{eb05Promise=null;throw e;});
    return eb05Promise;
  }
  async function defaultSetCards(){
    if(!eb05CardsPromise)eb05CardsPromise=fetch('/data/cards-by-set/EB05.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('EB05 artwork registry unavailable');return r.json();}).then(d=>{if(d.code!=='EB05'||!Array.isArray(d.cards))throw Error('Invalid EB05 artwork registry');return d.cards;}).catch(e=>{eb05CardsPromise=null;throw e;});
    return eb05CardsPromise;
  }
  function reviewedSetLinks(targets,products,cards,match){
    const links={};
    for(const target of targets){
      if(target.brand!=='onepiece'||target.language!=='ja'||upper(target.boxCode)!=='EB05')continue;
      const card=cards.find(c=>upper(c.fullId)===upper(target.fullId)&&upper(c.setCode)===upper(target.setCode)&&String(c.number)===String(target.number)&&c.image===target.image);
      if(!card||card.marketSource!=='snkrdunk'||!/^\d+$/.test(String(card.marketProductId))||(!card.officialId&&card.cardType!=='DON'))continue;
      const product=products.find(p=>String(p.id)===String(card.marketProductId));
      if(!product||product.setSnapshot!=='EB05'||product.kind!=='card'||product.language!=='ja'||upper(product.fullId)!==upper(card.fullId)||product.productNumber!==card.productNumber||!match.sameIdentity({...target,marketProductId:card.marketProductId,productNumber:card.productNumber},product))continue;
      links[['onepiece','EB05',upper(card.fullId)].join(':')]={id:String(card.marketProductId),brand:'onepiece',fullId:upper(card.fullId)};
    }
    return links;
  }
  const liveQuotes=new Map(),preparedProducts=new Map();
  function getPreparedProduct(id){const p=preparedProducts.get(String(id));return p&&Date.now()-Date.parse(p.gradeCheckedAt)<4200000?{...p}:null;}
  function cacheProduct(product){const stamp=Date.parse(product?.gradeCheckedAt||'');if(!/^\d+$/.test(String(product?.id))||!Number.isFinite(stamp)||Date.now()-stamp>4200000||stamp>Date.now()+300000)return;preparedProducts.set(String(product.id),{...product,image:product.image||product.thumbnailUrl||'',reviewedPrice:true,kind:'card',_productKind:'card',_brand:product.brand});if(preparedProducts.size>256)preparedProducts.delete(preparedProducts.keys().next().value);}
  async function defaultLiveQuote(id){
    const saved=liveQuotes.get(id);if(saved&&saved.until>Date.now())return saved.promise;
    const entry={until:Date.now()+60000};
    entry.promise=fetch('/api/card-grades?id='+encodeURIComponent(id),{signal:AbortSignal.timeout(12000)}).then(r=>{if(!r.ok)throw Error('Live quote unavailable');return r.json();}).catch(e=>{liveQuotes.delete(id);throw e;});
    liveQuotes.set(id,entry);return entry.promise;
  }
  function withLiveQuote(product,quote,now=Date.now()){
    const stamp=Date.parse(quote?.fetchedAt||'');
    if(!quote?.ok||String(quote.id)!==String(product.id)||!Number.isFinite(stamp)||stamp>now+300000||now-stamp>4200000)throw Error('Invalid live EB05 quote');
    const raw=quote.grades?.raw,absent=quote.noListingGrades?.includes('raw');
    const validCurrency=product.requiresRaw?['JPY','USD','KRW'].includes(raw?.currency):raw?.currency==='JPY';
    if(raw&&validCurrency&&Number.isFinite(raw.lowest_ask)&&raw.lowest_ask>0&&raw.active_count!==0&&raw.availability!=='no-listing'&&!absent)return {...product,grades:quote.grades,gradeCheckedAt:quote.fetchedAt,priceCheckedAt:quote.fetchedAt,minPrice:raw.lowest_ask,currency:raw.currency,listingCount:raw.active_count||1,priceStatus:'priced',catalogAsk:null,quoteUnavailable:false};
    if(absent&&!raw)return {...product,grades:quote.grades||{},gradeCheckedAt:quote.fetchedAt,priceCheckedAt:quote.fetchedAt,minPrice:null,currency:'JPY',listingCount:0,priceStatus:'no-listings',catalogAsk:null,quoteUnavailable:false};
    throw Error('Unconfirmed live EB05 availability');
  }
  function mergeSetProducts(products,extra){
    const rows=new Map(products.map(p=>[String(p.id),p]));
    for(const p of extra){
      if(p.brand!=='onepiece'||p.kind!=='card'||!/^\d+$/.test(String(p.id))||!/Extra Booster "Heroines Edition Vol\.2"/.test(p.name||''))continue;
      const old=rows.get(String(p.id)),stamp=row=>Date.parse(row?.priceCheckedAt||row?.fetchedAt||'')||0;
      const selected=old&&stamp(old)>=stamp(p)?old:p;
      const identity=p.fullId?{fullId:p.fullId,boxCode:p.boxCode,setCode:p.setCode,language:p.language,productNumber:p.productNumber,name:p.name,thumbnailUrl:p.thumbnailUrl}:{};
      const conflict=!!p.fullId&&selected===old&&old.productNumber!==p.productNumber;
      // New prices cannot replace an independently reviewed printed identity.
      // A conflicting international record must obtain a fresh Japanese quote.
      rows.set(String(p.id),{...selected,setSnapshot:'EB05',...identity,...(conflict?{minPrice:null,lastPrice:null,price:null,grades:{},noListingGrades:[],catalogAsk:null,priceStatus:'identity-conflict',quoteUnavailable:true,catalogMetadataConflict:true}:{})});
    }
    return [...rows.values()];
  }
  async function defaultDetails(){if(typeof loadCardsDetail!=='function')throw Error('Market details unavailable');return await loadCardsDetail();}
  async function defaultOverrides(){
    if(!overridePromise)overridePromise=fetch('/data/onepiece-card-overrides.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{}).catch(()=>{overridePromise=null;return {};});
    return overridePromise;
  }
  function reviewedLinks(targets,products,overrides,match){
    const links={};
    for(const target of targets){
      if(target.brand!=='onepiece'||!target.fullId)continue;
      if(target.marketLinkPolicy==='verified-only')continue;
      const key=upper(target.fullId),id=overrides?.[key],product=products.find(row=>String(row.id)===String(id));
      if(!id||!product||!match.sameIdentity(target,product))continue;
      links[[target.brand,upper(target.boxCode),key].join(':')]={id:String(id),brand:target.brand,fullId:key};
    }
    return links;
  }
  const asset=value=>{try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='cdn.snkrdunk.com'&&!u.username&&!u.password&&(!u.port||u.port==='443')?u.origin+u.pathname:'';}catch{return '';}};
  function mergeArtworkBindings(base,promo,printings){
    const extra=printings?.schemaVersion===1?printings:{};
    return {schemaVersion:1,links:[...(base.links||[]),...(promo?.schemaVersion===1?promo.links||[]:[]),...(extra.links||[])],
      variants:[...(base.variants||[]),...(extra.variants||[])],japaneseProducts:base.japaneseProducts||[]};
  }
  async function defaultArtworkBindings(){
    if(!root.document)return {schemaVersion:1,links:[]};
    if(!artworkPromise)artworkPromise=Promise.all([
      fetch('/data/contained-card-market-links.json?v=20261108-remaining1',{cache:'no-cache',signal:AbortSignal.timeout(12000)}).then(r=>{if(!r.ok)throw Error('Artwork links unavailable');return r.json();}),
      fetch('/data/onepiece-reviewed-promo-links.json?v=20261031-promo1',{cache:'no-cache',signal:AbortSignal.timeout(12000)}).then(r=>r.ok?r.json():{links:[]}).catch(()=>({links:[]})),
      fetch('/data/contained-printing-reviews.json',{cache:'no-cache',signal:AbortSignal.timeout(12000)}).then(r=>r.ok?r.json():null).catch(()=>null)
    ]).then(([base,promo,printings])=>{
      if(printings?.schemaVersion!==1)artworkPromise=null;
      return mergeArtworkBindings(base,promo,printings);
    }).catch(e=>{artworkPromise=null;throw e;});
    return artworkPromise;
  }
  function reviewedArtworkLinks(targets,products,document,match){
    const links={},byId=new Map(products.map(p=>[String(p.id),p])),keyFor=match.artworkKey||((card)=>[card.brand,upper(card.boxCode),upper(card.fullId||card.number),String(card.image||'')].join('|'));
    const records=new Map((document?.schemaVersion===1&&Array.isArray(document.links)?document.links:[]).map(r=>[keyFor(r),r]));
    for(const target of targets){
      if(target.language!=='ja')continue;
      const key=keyFor(target),record=records.get(key),own=byId.get(String(target.id||''));
      // A numeric source ID requires its exact market image as independent evidence.
      if(own&&asset(target.image)&&asset(target.image)===asset(own.thumbnailUrl||own.image)&&match.sameIdentity(target,own)){
        links[key]={id:String(own.id),brand:target.brand,fullId:upper(target.fullId)};continue;
      }
      const product=record&&byId.get(String(record.id));
      if(!product||!/^\d+$/.test(String(record.id))||upper(record.setCode)!==upper(target.setCode)||String(record.number||'')!==String(target.number||'')||
        record.marketName!==product.name||upper(record.marketProductNumber)!==upper(product.productNumber)||
        !asset(record.marketImage)||asset(record.marketImage)!==asset(product.thumbnailUrl||product.image)||
        !/^[a-f0-9]{64}$/.test(record.sourceSHA256||'')||!/^[a-f0-9]{64}$/.test(record.marketSHA256||'')||
        !match.sameIdentity(target,product))continue;
      links[key]={id:String(record.id),brand:target.brand,fullId:upper(target.fullId),...(record.priceBasis==='raw'?{requiresRaw:true}:{})};
    }
    return links;
  }
  function withRawDetail(product,details){
    const card=details?.cards?.[String(product.id)],raw=card?.grades?.raw;
    if(!raw)return {...product};
    if(product.setSnapshot==='EB05'&&(Date.parse(card.fetchedAt||'')||0)<(Date.parse(product.priceCheckedAt||'')||0))return {...product};
    const merged={...product,grades:{...(product.grades||{}),raw:{...raw}},gradeCheckedAt:card.fetchedAt||null};
    if(!card.fetchedAt){merged.priceCheckedAt=null;merged.fetchedAt=null;}
    return merged;
  }
  function reviewedArtworkVariants(targets,products,document,match){
    const found={},byId=new Map(products.map(p=>[String(p.id),p])),keyFor=match.artworkKey;
    if(typeof keyFor!=='function'||document?.schemaVersion!==1)return found;
    const records=new Map((Array.isArray(document.variants)?document.variants:[]).map(r=>[keyFor(r),r]));
    for(const target of targets){
      if(target.brand!=='pokemon'||target.language!=='ja'||target.bundle||target.quantity>1)continue;
      const key=keyFor(target),record=records.get(key);
      if(!record||upper(record.setCode)!==upper(target.setCode)||String(record.number||'')!==String(target.number||'')||
        !/^[a-f0-9]{64}$/.test(record.sourceSHA256||'')||!Array.isArray(record.versions)||record.versions.length<1||record.versions.length>4||record.versionCount!==record.versions.length)continue;
      const versions=[],ids=new Set(),labels=new Set();let valid=true;
      for(const proof of record.versions){
        const p=byId.get(String(proof.id)),label=String(proof.label||'');
        if(!p||!/^\d+$/.test(String(proof.id))||!label||label.length>40||ids.has(String(proof.id))||labels.has(label)||
          proof.marketName!==p.name||upper(proof.marketProductNumber)!==upper(p.productNumber)||
          !asset(proof.marketImage)||asset(proof.marketImage)!==asset(p.thumbnailUrl||p.image)||
          !/^[a-f0-9]{64}$/.test(proof.marketSHA256||'')||!match.sameIdentity(target,p)) {valid=false;break;}
        ids.add(String(proof.id));labels.add(label);
        versions.push({id:String(proof.id),label,product:{...p,sourceUrl:'https://snkrdunk.com/apparels/'+proof.id,...(record.priceBasis==='raw'?{requiresRaw:true}:{})}});
      }
      if(valid)found[key]=versions;
    }
    return found;
  }
  function reviewedJapaneseProducts(products,document){
    const proofs=new Map((document?.schemaVersion===1&&Array.isArray(document.japaneseProducts)?document.japaneseProducts:[]).map(r=>[String(r.id),r]));
    return products.map(p=>{
      const proof=proofs.get(String(p.id));
      if(!proof||p.brand!=='pokemon'||p.kind!=='card'||p.language&&!['ja','jp'].includes(p.language)||
        proof.marketName!==p.name||upper(proof.marketProductNumber)!==upper(p.productNumber)||!asset(proof.marketImage)||asset(proof.marketImage)!==asset(p.thumbnailUrl||p.image)||
        proof.sourceUrl!=='https://snkrdunk.com/apparels/'+p.id||!/[ぁ-んァ-ン一-龯]/.test(proof.originalTitleJa||'')||/英語版|韓国語版|中国語版|English|Korean|Chinese/i.test(proof.originalTitleJa)||
        !/^[a-f0-9]{64}$/.test(proof.marketPageSHA256||'')||!/^[a-f0-9]{64}$/.test(proof.marketSHA256||'')||!/^[a-f0-9]{64}$/.test(proof.sourceSHA256||''))return p;
      return {...p,language:'ja',originalJapaneseSourceVerified:true};
    });
  }
  async function prepareTargets(identities,{isCurrent=()=>true,services={},includeLegendOffers=false}={}){
    const targets=identities.map(targetFor),match=services.match||root.ContainedCardMatch;
    const unavailable=()=>targets.map(target=>({...target,snkrdunkStatus:'unknown',sourceUnavailable:true}));
    if(!match||!isCurrent())return unavailable();
    let products;try{products=await(services.loadProducts||defaultProducts)();if(!Array.isArray(products))throw Error('Invalid market catalogue');}catch{return unavailable();}
    if(!isCurrent())return unavailable();
    if(targets.some(t=>t.brand==='onepiece'&&upper(t.boxCode)==='EB05'))try{products=mergeSetProducts(products,await(services.loadSetProducts||defaultSetProducts)());}catch{}
    if(!isCurrent())return unavailable();
    let overrides={};if(targets.some(target=>target.brand==='onepiece'))try{overrides=await(services.loadOverrides||defaultOverrides)();}catch{}
    if(!isCurrent())return unavailable();
    let eb05Links={};
    if(targets.some(t=>t.brand==='onepiece'&&upper(t.boxCode)==='EB05'))try{eb05Links=reviewedSetLinks(targets,products,await(services.loadSetCards||defaultSetCards)(),match);}catch{}
    if(!isCurrent())return unavailable();
    let artworkBindings={schemaVersion:1,links:[]};try{artworkBindings=await(services.loadArtworkBindings||defaultArtworkBindings)();}catch{}
    if(!isCurrent())return unavailable();
    products=reviewedJapaneseProducts(products,artworkBindings);
    const links={...eb05Links,...reviewedLinks(targets,products,overrides,match),...(root.CardCatalogRepairs?.verifiedLinks?.(targets,products)||{}),...reviewedArtworkLinks(targets,products,artworkBindings,match)},resolve=match.createResolver(products,links,services.candidateProofs||{}),versions=reviewedArtworkVariants(targets,products,artworkBindings,match);
    for(const target of targets){
      if(includeLegendOffers){
        const offers=match.legendOffers?.(target,products);
        if(offers?.length){
          target.legendOffers=offers;target.snkrdunkStatus='legend-offers';continue;
        }
      }
      if(!['pokemon','onepiece'].includes(target.brand)||target.language!=='ja'||target.bundle===true||target.quantity>1||target.kind==='box'){target.snkrdunkStatus='unlinked';continue;}
      const result=resolve(target);target.snkrdunkStatus=result.status;
      if(!['matched','verified-link','conflict'].includes(result.status)&&typeof match.artworkKey==='function'&&versions[match.artworkKey(target)]){
        target.snkrdunkStatus='variant-linked';target.snkrVariants=versions[match.artworkKey(target)];continue;
      }
      if(['unlinked','ambiguous','artwork-pending'].includes(result.status)){
        const candidates=typeof resolve.candidates==='function'?resolve.candidates(target):[];
        target.marketCandidates=[...new Map(candidates.filter(product=>{
          if(!/^\d+$/.test(String(product?.id))||product.brand!==target.brand||product.kind!=='card'||match.foreign?.(product))return false;
          return typeof match.sameIdentity!=='function'||match.sameIdentity(target,product,services.candidateProofs||{});
        }).map(product=>[String(product.id),{id:String(product.id),name:String(product.name||''),
          thumbnailUrl:asset(product.thumbnailUrl||product.image)?String(product.thumbnailUrl||product.image):'',
          productNumber:String(product.productNumber||'')}])).values()].slice(0,12);
        if(result.status==='unlinked'&&target.marketCandidates.length)target.snkrdunkStatus='artwork-pending';
      }
      if(result.status==='matched'){
        const product=products.find(row=>String(row.id)===String(result.id));
        if(product){target.snkrdunkId=String(result.id);target.snkrProduct=result.proof?.requiresRaw?{...product,requiresRaw:true}:product;}
      }
    }
    let details={cards:{}},detailsFailed=false;
    if(targets.some(target=>target.snkrProduct||target.snkrVariants))try{details=await(services.loadDetails||defaultDetails)();if(!details?.cards||typeof details.cards!=='object')throw Error('Invalid detail catalogue');}catch{details={cards:{}};detailsFailed=true;}
    if(!isCurrent())return unavailable();
    return await Promise.all(targets.map(async target=>{
      if(target.snkrVariants){
        const variants=await Promise.all(target.snkrVariants.map(async v=>({...v,product:v.product.requiresRaw?
          await reviewedRawProduct(v.product,services):withRawDetail(v.product,details)})));
        return {...target,snkrVariants:variants,detailsStatus:detailsFailed?'unavailable':'available'};
      }
      if(!target.snkrProduct)return target;
      if(target.snkrProduct.requiresRaw){
        const product=await reviewedRawProduct(target.snkrProduct,services);
        return {...target,snkrProduct:product,sourceUnavailable:!!product.quoteUnavailable,detailsStatus:'available'};
      }
      let product=withRawDetail(target.snkrProduct,details);
      if(upper(target.boxCode)==='EB05'&&links[['onepiece','EB05',upper(target.fullId)].join(':')]){
        try{product=withLiveQuote(product,await(services.loadLiveQuote||defaultLiveQuote)(product.id));
          product={...product,reviewedPrice:true,image:target.image,thumbnailUrl:target.image,nameKo:target.nameKo||target.name,_brand:'onepiece',brand:'onepiece',kind:'card',_productKind:'card'};preparedProducts.set(String(product.id),product);}
        catch{return {...target,sourceUnavailable:true};}
      }

      if(root.CardCatalogRepairs?.reviewedProduct?.(product.id))product=await root.CardCatalogRepairs.quoteProduct(product);
      return {...target,snkrProduct:product,sourceUnavailable:!!product.quoteUnavailable,
        detailsStatus:product.reviewedPrice?'available':detailsFailed?'unavailable':'available'};
    }));
  }
  async function reviewedRawProduct(product,services){
    try{
      const response=await (services.loadLiveQuote||defaultLiveQuote)(product.id);
      const raw=withLiveQuote({...product,requiresRaw:true},response);
      const checked={...raw,reviewedPrice:true,rawVerifiedAt:response.fetchedAt,noListingGrades:response.noListingGrades||[],
        sourceUrl:'https://snkrdunk.com/apparels/'+product.id};
      cacheProduct(checked);
      return checked;
    }catch{return {...product,quoteUnavailable:true};}
  }
  // The M7 inventory ships its reviewed single-card IDs alongside the printing.
  // Resolve on click even when a client still has the pre-release search catalogue.
  function m7Product(card){
    const p=card.marketProduct;
    if(card.brand!=='pokemon'||card.language!=='ja'||card.setCode!=='M7'||card.boxCode!=='M7'||
       card.bundle||card.quantity>1||!/^\d{3}\/078$/.test(card.number)||!/^\d+$/.test(p?.id||'')||
       p.productNumber!=='pkmn-tcg-M7-'+card.number.slice(0,3)||
       !String(p.name).endsWith(' '+card.rarity+' [M7 '+card.number+'](Expansion Pack "Aura Seeker")'))return null;
    return {id:p.id,name:p.name,productNumber:p.productNumber,kind:'card',brand:'pokemon',language:'ja',
      thumbnailUrl:card.image,url:'https://snkrdunk.com/en/trading-cards/'+p.id};
  }
  async function m7Market(product,services){
    if(product.quoteUnavailable)return {sourceUnavailable:true};
    if(Object.values(product.grades||{}).some(g=>g?.lowest_ask>0))return {openSnkr:true};
    if(!['raw','psa10','psa9'].every(g=>product.noListingGrades?.includes(g)))return {sourceUnavailable:true};
    try{
      const id=product.id;
      const load=services.loadActivity|| (async id=>{
        const response=await fetch('/api/card-grades?id='+id+'&activity=M7',{signal:AbortSignal.timeout(7000)});
        if(!response.ok)throw Error('SNKRDUNK activity unavailable');
        return response.json();
      });
      const [activity,archive]=await Promise.all([load(id),(services.loadHistory||globalThis.loadMarketHistory)?.(id)]);
      const recorded=archive?.history?.some(row=>Object.entries(row||{}).some(([k,v])=>/(volume|_price)$/.test(k)&&Number(v)>0));
      if(activity?.ok&&activity.id===id&&Number.isSafeInteger(activity.lastSaleJpy)&&activity.lastSaleJpy>0){
        const label=activity.saleGrade==='raw'?'A급':activity.saleGrade==='psa10'?'PSA 10':activity.saleGrade==='psa9'?'PSA 9':'등급 미확인';
        return {lastSaleJpy:activity.lastSaleJpy,saleLabel:label};
      }
      if(recorded)return {openSnkr:true};
      if(!activity?.ok||activity.id!==id)return {sourceUnavailable:true};
      if(activity.hasOffer===true)return {otherOffer:true};
      if(activity.lastSaleJpy===null&&activity.hasOffer===false)return {allowReference:true};
    }catch{ /* An unavailable market is not an empty market. */ }
    return {sourceUnavailable:true};
  }
  async function prepareTarget(identity,options={}){
    const single=m7Product(identity);
    if(single&&options.isCurrent?.()!==false){
      const product=await reviewedRawProduct(single,options.services||{});
      const market=await m7Market(product,options.services||{});
      return {...targetFor(identity),snkrdunkStatus:'matched',snkrdunkId:single.id,snkrProduct:product,
        ...market,detailsStatus:market.sourceUnavailable?'unavailable':'available'};
    }
    if(identity.brand==='pokemon'&&identity.boxCode==='M7')return {...targetFor(identity),sourceUnavailable:true};
    const target=(await prepareTargets([identity],{...options,includeLegendOffers:true}))[0];
    if(!target.legendOffers?.length||options.isCurrent?.()===false)return target;
    const services=options.services||{};
    await Promise.all(target.legendOffers.map(async offer=>{
      const p=await reviewedRawProduct(offer.product,services);
      const raw=p.grades?.raw;
      if(p.quoteUnavailable){offer.quote={status:'unknown',source:'snkrdunk'};return;}
      if(raw?.lowest_ask>0){
        offer.quote={status:'priced',source:'snkrdunk',amount:raw.lowest_ask,currency:raw.currency,condition:'raw',
          priceKind:'lowest_listing_ask',sourceUrl:p.sourceUrl,observedAt:p.rawVerifiedAt,valuationEligible:false};
      }else{
        offer.quote={status:'none'};
        // A generic shop row cannot price a first edition, reprint or two-card lot.
        if(offer.kind==='single'&&!offer.edition){
          const fallback=services.fallback||root.CardPriceFallback;
          if(fallback?.lookup){
            const shop=await fallback.lookup({...target,legendOffers:undefined,snkrdunkStatus:'matched',snkrdunkId:offer.id,snkrProduct:p},{...services.fallbackOptions,isCurrent:options.isCurrent});
            if(shop.status==='priced'&&shop.source==='yuyutei')offer.quote=shop;
          }
        }
      }
    }));
    return target;
  }
  async function hydrate(container,{isCurrent=()=>true,services={}}={}){
    const match=services.match||root.ContainedCardMatch,fallback=services.fallback||root.CardPriceFallback;
    if(!container||!match||!fallback)return [];
    const entries=[];
    for(const host of container.querySelectorAll('[data-contained-price]')){
      const token={};tokens.set(host,token);
      const item=host.closest('.set-card-item[data-card-identity]');let identity;
      try{identity=JSON.parse(item?.dataset.cardIdentity||'null');}catch{continue;}
      if(!identity||!['pokemon','onepiece'].includes(identity.brand)||identity.language!=='ja')continue;
      const current=()=>tokens.get(host)===token&&host.isConnected!==false&&isCurrent();
      entries.push({host,identity,current});
    }
    if(!entries.length||!isCurrent())return [];
    const delayed=entry=>{const result={status:'unknown',source:'snkrdunk',notes:['SNKRDUNK 가격 확인 지연']};if(entry.current())entry.host.innerHTML='<span class="card-price-fallback cpf-none">SNKRDUNK 가격 확인 지연</span>';return result;};
    let targets;try{targets=await prepareTargets(entries.map(entry=>entry.identity),{isCurrent,services});}catch{return entries.map(delayed);}
    if(!isCurrent())return [];
    let cursor=0;const results=new Array(entries.length);
    async function worker(){
      while(cursor<entries.length){const index=cursor++,entry=entries[index];if(!entry.current())continue;
        try{
        const target=targets[index];
        if(target.sourceUnavailable){results[index]=delayed(entry);continue;}
        let result;
        if(target.detailsStatus==='unavailable'&&target.snkrProduct){result=fallback.resolve(target);if(result.status!=='priced'){results[index]=delayed(entry);continue;}}
        if(target.bundle===true||target.quantity>1||target.kind==='box'){
          result=fallback.resolve({...target,language:'unavailable'});
        }else if((target.unprintedNumber||!target.fullNumber)&&!target.snkrProduct&&!target.snkrVariants){
          result=fallback.resolve({...target,language:'unavailable'});
        }else result=await fallback.lookup(target,{isCurrent:entry.current});
        if(entry.current()){
          const html=fallback.render(result,{compact:true});
          entry.host.innerHTML=html;
          results[index]=result;
        }
        }catch{results[index]=delayed(entry);}
      }
    }
    await Promise.all(Array.from({length:Math.min(4,entries.length)},worker));return results;
  }
  return {hydrate,prepareTarget,targetFor,reviewedLinks,reviewedArtworkLinks,reviewedArtworkVariants,reviewedJapaneseProducts,mergeArtworkBindings,isBreakPrinting,withRawDetail,mergeSetProducts,reviewedSetLinks,withLiveQuote,getPreparedProduct,cacheProduct};
});
