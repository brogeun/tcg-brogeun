/* Contained-card identity only. Never infer an artwork from p1/p2 order or price. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ContainedCardMatch = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const escape = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const upper = value => String(value || '').toUpperCase();
  const artworkKey = card => [card.brand, upper(card.boxCode), upper(card.fullId || card.number), String(card.image || '')].join('|');
  const proofFor = (card, verified) => verified[[card.brand, upper(card.boxCode), upper(card.fullId)].join(':')] || verified[artworkKey(card)];
  // Only aliases established by an actual productNumber; never collapse split sets.
  const aliases = {
    'ADV4':['ADVEX'], // Local Magma vs Aqua (080); SNKRDUNK ADV4 is a different 083-card set.
    'BW1-BB':['BW1-B','BW1'], 'BW1-BW':['BW1-W','BW1'],
    'BW3-BH':['BW3-W'], 'BW3-BP':['BW3-P'],
    'BW5-BRN':['BW5-O'], 'BW5-BRZ':['BW5-G'],
    'BW6-BC':['BW6-W'], 'BW6-BF':['BW6-B'],
    'BW8-BRF':['BW8-K'], 'BW8-BRN':['BW8-N'],
    'XY1-BX':['XY1-X'], 'XY1-BY':['XY1-Y'],
    'XY5-BG':['XY5-G'], 'XY5-BT':['XY5-T'],
    'XY8-BB':['XY8-B'], 'XY8-BR':['XY8-R'],
    'XY11-BB':['XY11-E','XY11-2'], 'XY11-BR':['XY11-R','XY11-1'],
    'L1-BHG':['L1-H'], 'L1-BSS':['L1-S'], 'L2':['L2-L'],
    'DP4-BD':['DP4-DR'], 'DP4-BM':['DP4-MP'],
    'DP5':['DP5-CS'], // Local Cry from the Mysterious, not Temple of Wrath (DP5-TW).
    'CL1':['PMCG1'], 'CL2':['PMCG2'], 'CL3':['PMCG3'], 'CL4':['PMCG4'],
    'GYM1':['PMCG-G1'], 'GYM2':['PMCG-G2'],
    'BSTXY':['XY-BEST','XY'], // The Best of XY prints XY; the 171-card fraction stays required.
    'DPT-MRP09':['M'], // Movie cards retain the 022-card printed fraction.
    'WCP':['PCG-WCP','PCG-WC'], // Same /108 World Champions Pack namespace on the original market.
    'ADV4-SEAL':['ADV4'], // Undone Seal prints /083; Magma vs Aqua retains /080.
    'DP5-TW':['DP5-TW'],
    'VS-MANAPHY':['PCG-MVS-M'] // Reviewed 2006 VS /019 movie deck namespace.
  };
  const legacy = card => card.brand === 'pokemon' && !/\d+\/\d+/.test(card.number || '') &&
    (/\bNo\.\s*\d+/i.test(card.name || '') || /^No\./i.test(card.number || ''));
  const paired = product => /\bLEGEND\b/i.test(product.name||'') && /\[\S+\s+\d{3}-\d{3}\/\d+\]|\b2\s*piece\s*set\b/i.test(product.name||'');
  function legendOffers(card,products){
    if(card.brand!=='pokemon'||card.language!=='ja'||! /\bLEGEND\b/i.test(card.name||''))return [];
    const printed=String(card.number||'').match(/^(\d{3})(?:-(\d{3}))?\/(\d+)$/);
    if(!printed)return [];
    const code=upper(card.setCode||card.boxCode),codes=[code,...(aliases[code]||[])];
    const numbered=[],withoutNumber=[];
    for(const p of products){
      if(p.brand!=='pokemon'||p.kind!=='card'||!/^\d+$/.test(String(p.id))||! /\bLEGEND\b/i.test(p.name||'')||foreign(p))continue;
      const bracket=p.name.match(/\[([\w-]+)(?:\s+(\d{3})(?:-(\d{3}))?\/(\d+))?\]/);
      if(!bracket||!codes.includes(upper(bracket[1])))continue;
      const kind=paired(p)?'set':'single';
      const edition=/\b(?:1ED|1ST(?:\s+EDITION)?)\b/i.test(p.name)?'1st Edition':/\b(?:RESALE|REPRINT|UNLIMITED)\b/i.test(p.name)?'재판':'';
      const entry={kind,edition,id:String(p.id),product:p};
      if(!bracket[2]){
        if(kind==='set')withoutNumber.push(entry);
        continue;
      }
      if(bracket[4]!==printed[3])continue;
      if(printed[2]?(bracket[2]!==printed[1]||bracket[3]!==printed[2]):![bracket[2],bracket[3]].includes(printed[1]))continue;
      numbered.push(entry);
    }
    // Some first-edition sets print only [L3] in the title and share a SKU
    // with a half. Require a numbered set of the same characters and release.
    const characters=p=>upper(p.name.split(/\bLEGEND\b/i)[0]).trim();
    const sameRelease=withoutNumber.filter(e=>numbered.some(n=>n.kind==='set'&&characters(n.product)===characters(e.product)));
    return [...new Map([...numbered,...sameRelease].map(e=>[e.id,e])).values()];
  }
  function numberOf(card) {
    return String(card.baseNumber || card.number || (String(card.name || '').match(/\bNo\.\s*(\d+)/i) || [])[1] || '')
      .replace(/^No\.\s*/i, '').split(/[\/_]/)[0].replace(/^0+(?=\d)/, '');
  }
  function foreign(product) {
    const language = String(product.language || '').toLowerCase();
    return (language && !['ja', 'jp', 'japanese', '日本語'].includes(language)) ||
      /(?:^|-)(?:tcg|pkmn)-(?:en|eng|cn|zh|kr|ko|fr|de|it|es|pt|th|id)(?:-|$)/i.test(product.productNumber || '') ||
      /(?:pkmn|pokemon)-tcg-(?:en|eng|cn|zh(?:-tw)?|tc|kr|ko|fr|de|it|es|pt|th|id)-/i.test([product.thumbnailUrl,product.image,product.imageUrl].filter(Boolean).join(' ')) ||
      (product.originalJapaneseSourceVerified!==true&&/\((?:Sword & Shield|Sun & Moon|Scarlet & Violet|Black & White|XY)\s*["“]/i.test(product.name || '')) ||
      /\[[^\]]*\b(?:EN|ENG|CHN|ZH|CN|KR|KOR|KO|FR|DE|IT|ES|PT|TH|ID)\b[^\]]*\]|\b(?:English|Chinese|Korean|French|German)\s+(?:Ver|Version|Edition)|(?:英語|韓国語|中国語|フランス語|ドイツ語|イタリア語|スペイン語|タイ語|ポルトガル語|インドネシア語)版/i.test(product.name || '');
  }
  function sameIdentity(card, product, candidateProofs = {}) {
    if (!product || product.brand !== card.brand || product.kind === 'box' || foreign(product)) return false;
    // Bind numberless EB05 DON!! to its reviewed product, never by the shared code.
    if (card.brand === 'onepiece' && upper(card.boxCode) === 'EB05' &&
        /^EB05-DON_SNKR\d+$/.test(upper(card.fullId))) {
      return String(card.marketProductId || '') === String(product.id) &&
        upper(card.fullId) === 'EB05-DON_SNKR' + product.id &&
        card.productNumber === 'OPC-TCG-EB-05-DON' &&
        product.productNumber === card.productNumber &&
        /^DON!! Card(?:\s|\()/.test(product.name || '') &&
        /Extra Booster "Heroines Edition Vol\.2"/.test(product.name || '');
    }
    const code = upper(card.setCode || card.boxCode), num = numberOf(card);
    // Numberless DON!! designs require the reviewed full artwork identity.
    // OP-17-DON alone is shared by four designs, two finishes and two languages.
    if(card.brand==='onepiece'&&/^OP\d+-DON-\d{2}(?:_P1)?$/.test(upper(card.fullId)))return product.cardType==='DON'&&
      code===upper(product.setCode)&&upper(card.fullId)===upper(product.fullId)&&product.language==='ja';
    if (!num || !code) return false;
    const pn = upper(product.productNumber), name = String(product.name || '');
    // Some English catalogue entries reuse the Japanese productNumber. The
    // printed fraction in their title must not contradict the source card.
    if (card.brand === 'pokemon' && code === 'SV2A' && card.finish) {
      const marker = {standard:'', 'monster-ball':'Monster Ball Mirror', 'master-ball':'Master Ball Mirror'}[card.finish];
      const listing = name.trim().match(/^(.+?)\[SV2a (\d{3}\/165)\]\(Enhanced Expansion Pack "Pokemon Card 151"\)$/i);
      const listedFinish = listing?.[1].split(': ')[1]?.trim() || '';
      return !!listing && marker !== undefined && listedFinish === marker && listing[2] === card.number &&
        String(card.id) === String(product.id) && pn === 'PKMN-TCG-SV2A-' + listing[2].split('/')[0] &&
        upper(card.name).trim() === upper(name).trim();
    }
    const sourceFraction=String(card.number||'').match(/(\d+)\/(\d+)/);
    const listedFraction=name.match(/\[?(\d+)\/(\d+)\]?/);
    const codes = [code, ...(aliases[code] || [])].filter(c=>c!=='BW1'||code==='BW1'||(num==='56'&&Number(sourceFraction?.[2])===53));
    if(sourceFraction&&/\bLEGEND\b/i.test(card.name||'')&&paired(product)) {
      const pair=name.match(/\[([^\s\]]+)\s+(\d{3})-(\d{3})\/(\d+)\]/);
      if(pair)return codes.includes(upper(pair[1]))&&[Number(pair[2]),Number(pair[3])].includes(Number(sourceFraction[1]))&&Number(pair[4])===Number(sourceFraction[2]);
      return codes.some(c=>new RegExp('(?:^|-)'+escape(c)+'-(?:0*'+escape(num)+'-\\d+|\\d+-0*'+escape(num)+')$','i').test(pn));
    }
    if(sourceFraction&&listedFraction&&(Number(sourceFraction[1])!==Number(listedFraction[1])||Number(sourceFraction[2])!==Number(listedFraction[2])))return false;
    // Some 2009 movie products have a generic market SKU and omit M from the
    // number bracket. The complete fraction AND acquisition title are required;
    // 042/DPt-P and the other two Pichu artworks must never become candidates.
    if(card.brand==='pokemon'&&code==='DPT-MRP09'&&sourceFraction&&listedFraction&&
       Number(sourceFraction[2])===22&&/^PKMN-TCG-\d+$/.test(pn)&&
       /(?:Movie Release Commemorative Random Pack\s*2009|映画公開記念ランダムパック\s*2009)/i.test(name))return true;
    if (legacy(card)) {
      // TCG Collector's No. is an inventory position, NOT a printed card number.
      // Limit to the actual set namespace + exact character/title, then require
      // artwork confirmation (or explicit selection) in resolve below.
      const normalized = value => String(value).normalize('NFKC').replace(/[‘’]/g,"'")
        .replace(/^Basic (?=(?:Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Fairy) Energy\b)/i,'')
        .replace(/\s*♂/g,'(Male)').replace(/\s*♀/g,'(Female)').replace(/é/g,'e')
        .replace(/^Rocket's /i,"Team Rocket's ").replace(/^Technical Machine:\s*/i,'Technical Machine ')
        .replace(/Quiz #(\d+)/i,'Quiz Part $1')
        .replace(/^Unown \[([A-Z!?])\]/i,'Unown $1').replace(/\s+/g,' ').trim();
      const title = normalized(String(card.name || '').replace(/\s*\([^)]*No\.\s*\d+\).*$/i,''));
      if (!title || /Promotion|プロモ|Starter|Start Deck|Half Deck|Movie|Prize/i.test(name)) return false;
      const namespaces=aliases[code] || [code];
      const inSet=namespaces.some(c=>new RegExp('(?:^|-)' + escape(c) + '(?:-|$)','i').test(pn) ||
        new RegExp('\\[' + escape(c) + '(?:\\s|\\])','i').test(name));
      const proof=candidateProofs[[card.brand,upper(card.boxCode),card.name].join(':')];
      const checkedTranslation=proof?.products?.some(p=>String(p.id)===String(product.id)&&p.name===product.name&&p.productNumber===product.productNumber);
      return inSet && (checkedTranslation || new RegExp('^'+escape(title)+'(?=\\s*(?:\\[|\\(|\\*|:|LV\\.?|(?:C|U|R|RR|SR)\\b|$))','i').test(normalized(name)));
    }
    // A short set code cannot match a nested namespace. For example,
    // DP3-SD-0001 is a DP3 card, never SD (V Starter Deck) card 001.
    const numberedNamespace=card.brand==='pokemon'?'^(?:PKMN-TCG-)?':'(?:^|-)';
    if (codes.some(c => new RegExp(numberedNamespace + escape(c) + '-0*' + escape(num) + '$', 'i').test(pn))) return true;
    if (codes.some(c => new RegExp('\\[' + escape(c) + '(?:\\s+|-)0*' + escape(num) + '(?:/|\\]|\\s)', 'i').test(name))) return true;
    // Old Japanese sets use No. instead of collection numbers. Require exact title,
    // not just the Pokémon's name or a generic national Pokédex number.
    return /^No\./i.test(card.number || '') || /\bNo\.\s*\d+/i.test(card.name || '')
      ? upper(name).replace(/\s+/g, ' ').trim() === upper(card.name).replace(/\s+/g, ' ').trim()
      : false;
  }
  const vintageNamespace=product=>product.brand==='pokemon'&&/(?:^|-)(?:ADV[1-4]|PCG[1-9]|DP[1-6]|PT[1-4]|E[1-5]|NEO[1-4]|PMCG[1-4]|PMCG-G[12])(?:-|$)/i.test(product.setCode||product.boxCode||product.productNumber||'');
  const editionSpecific=product=>/\b(?:1ED|1ST(?:\s+EDITION)?|FIRST\s+EDITION|UNLIMITED|NO\s+RARITY)\b/i.test(String(product.name||'').replace(/\([^)]*\bExpansion Pack\b[^)]*\)/gi,''));
  function special(product) {
    // "Champion of the Sky" is the ADV3 set title. Only this old-set wrapper
    // is ignored; Winner/Prize/Parallel on the actual product remain decisive.
    const name=vintageNamespace(product)?String(product.name||'').replace(/\((?:Pokemon Card(?: Game)?(?:\s+(?:ADV|neo))?\s+)?Expansion Pack(?:\s+Vol\.?\s*\d+)?\s+["“][^"”]+["”]\)/gi,''):String(product.name||'');
    return /-(?:P|SP|SPC|RSP|TR|GSP|RP)(?=[\s[(])|Parallel|パラレル|Comic|コミパラ|Premium\s*Card|Promotion|プロモ|Anniversary|Champion|Flagship|Tournament|Prize|Winner|Reverse\s*Holo|Master\s*Ball|Monster\s*Ball|Mirror|ミラー|マスターボール/i.test(name);
  }
  function resolve(card, products, verified = {}, candidateProofs = {}) {
    const fullId = upper(card.fullId || ''), key = [card.brand, upper(card.boxCode), fullId].join(':');
    if (card.brand === 'pokemon' && upper(card.boxCode || card.setCode) === 'SV2A' && card.finish) {
      const product = products.find(p => String(p.id) === String(card.id));
      return product && sameIdentity(card, product) ? {status:'matched', id:String(product.id)} :
        {status:product ? 'conflict' : 'artwork-pending', id:null};
    }
    const proof = proofFor(card, verified);
    if (proof && /^\d+$/.test(String(proof.id)) && proof.brand === card.brand && upper(proof.fullId) === fullId) {
      const product = products.find(p => String(p.id) === String(proof.id));
      // A verified link can exist before the price feed contains that product.
      if (product && !sameIdentity(card, product, candidateProofs)) return {status: 'conflict', id: null};
      return {status: product ? 'matched' : 'verified-link', id: String(proof.id), proof};
    }
    if(card.marketLinkPolicy==='verified-only'&&!/^OP\d+-DON-\d{2}(?:_P1)?$/.test(fullId))return {status:'unlinked',id:null};
    const candidates = [...new Map(products.filter(p => sameIdentity(card, p, candidateProofs)).map(p => [String(p.id), p])).values()];
    if(card.brand==='onepiece'&&/^OP\d+-DON-\d{2}(?:_P1)?$/.test(fullId))return {status:candidates.length===1?'matched':candidates.length?'ambiguous':'unlinked',id:candidates.length===1?String(candidates[0].id):null};
    if(candidates.length&&candidates.every(paired))return {status:'paired-product',id:null};
    if (card.brand === 'pokemon' && card.id) {
      const direct = candidates.find(p => String(p.id) === String(card.id));
      if (direct) return {status: 'matched', id: String(direct.id)};
    }
    // Rebuilt source lists contain plain cards. An edition-only market listing
    // must not become the plain card's price merely because it is the only one.
    if (card.marketLinkPolicy === 'verified-only') {
      return {status: candidates.length ? 'artwork-pending' : 'unlinked', id: null};
    }
    if (legacy(card)) return {status:candidates.length ? 'artwork-pending' : 'unlinked', id:null};
    if (card.brand === 'pokemon' && special(card)) return {status: 'artwork-pending', id: null};
    if (card.brand === 'onepiece' && fullId) {
      const artwork = candidates.filter(p => {
        const url = p.thumbnailUrl || p.image || '';
        return new RegExp('/' + escape(fullId) + '\\.(?:png|jpe?g|webp)(?:[?#]|$)', 'i').test(url);
      });
      if (artwork.length === 1) return {status: 'matched', id: String(artwork[0].id)};
      if (fullId.includes('_')) return {status: 'artwork-pending', id: null};
    }
    // Removing a misleading set title cannot turn a lone 1ED product into the
    // generic card's quote. An exact reviewed artwork proof still wins above.
    if(vintageNamespace(card)&&candidates.some(editionSpecific))return {status:candidates.length>1?'ambiguous':'artwork-pending',id:null};
    const plain = candidates.filter(p => !special(p) && !paired(p));
    return plain.length === 1 ? {status: 'matched', id: String(plain[0].id)} :
      {status: plain.length > 1 ? 'ambiguous' : 'unlinked', id: null};
  }
  function createResolver(products, verified = {}, candidateProofs = {}) {
    const pools = new Map();
    function poolFor(card) {
      const code = upper(card.setCode || card.boxCode), key = card.brand + ':' + code;
      if (!pools.has(key)) {
        const codes = [code, ...(aliases[code] || [])];
        pools.set(key, products.filter(p => p.brand === card.brand &&
          codes.some(c => upper(p.setCode)===c || upper(p.name).includes(c) || upper(p.productNumber).includes(c))));
      }
      return pools.get(key);
    }
    const find = card => {
      const proof = proofFor(card, verified);
      const pool = poolFor(card);
      // Include the verified product even if its metadata is inconsistent, so
      // resolve can report a conflict instead of silently trusting the ID.
      const product = proof && products.find(p => String(p.id) === String(proof.id));
      return resolve(card, product && !pool.includes(product) ? [...pool, product] : pool, verified, candidateProofs);
    };
    find.candidates = card => [...new Map(poolFor(card).filter(p=>sameIdentity(card,p,candidateProofs)).map(p=>[String(p.id),p])).values()];
    return find;
  }
  return {resolve, createResolver, sameIdentity, numberOf, foreign, aliases, legacy, paired, legendOffers, artworkKey};
});
