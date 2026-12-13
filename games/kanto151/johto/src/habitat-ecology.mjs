// Visual habitat context. No saves, levels, rewards, collision or population
// rules are owned here. Every live native slot has a reviewed environment.
const freeze=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
const notes=freeze({
 meadow:'길 바깥의 풀숲과 트인 빈터를 천천히 둘러보세요.',
 breeze:'바람이 통하는 낮은 풀밭과 빈터 가장자리를 살펴보세요.',
 flower:'꽃과 낮은 잎 사이에 머무는 작은 기척을 찾아보세요.',
 glade:'숲 사이로 빛이 드는 꽃빈터를 살펴보세요.',
 shade:'나무 그늘과 낙엽이 쌓인 자리를 살펴보세요.',
 roots:'오래된 나무뿌리와 떨어진 껍질 곁을 살펴보세요.',
 branches:'고목 아래의 잎과 가지 사이에 작은 기척이 숨어 있어요.',
 bank:'물이 닿는 둑과 갈대 사이를 살펴보세요.',
 stone:'풀밭과 돌틈이 만나는 마른 자리를 살펴보세요.',
 warmstone:'볕에 데워진 흙과 드러난 바위 주변을 살펴보세요.',
 ruins:'오래된 돌기둥과 문양이 남은 회랑을 둘러보세요.',
 ridge:'바람이 부는 능선과 바위 가장자리를 살펴보세요.',
 mountain:'산악 초원의 풀숲과 완만한 바위턱을 둘러보세요.',
 training:'마을에서 조금 벗어난 단단한 흙바닥을 살펴보세요.',
 shallow:'얕은 여울과 물가 가까이에서 기척을 찾아보세요.',
 reef:'산호와 돌여울 사이의 얕은 물길을 살펴보세요.',
 deepwater:'목교나 물가의 안전한 자리에서 깊은 물길을 살펴보세요.',
 coldground:'눈·서리 사이로 드러난 흙과 바위틈을 살펴보세요.',
 iceground:'얼어붙은 물을 피해 눈 쌓인 돌길을 따라가 보세요.',
 iceshelter:'얼음 회랑의 바위 그늘과 마른 돌턱을 살펴보세요.',
 crystal:'푸른 결정이 비추는 돌회랑을 둘러보세요.',
 caveair:'천장 가까운 바위와 바깥바람이 드는 곳을 살펴보세요.',
 cavestone:'깊은 물을 피해 마른 돌길과 바위틈을 살펴보세요.',
 paintedwood:'나무 울타리에 남은 색과 주변의 발자국을 살펴보세요.',
});
const row=(type,place)=>({habitatType:type,...(place?{place}:{})});
const contexts=freeze({
 wakaba:{sentret:row('meadow'),sentret2:row('warmstone','볕드는 바위풀밭'),mareep:row('meadow'),hoothoot:row('shade'),ledyba:row('flower'),hoppip:row('breeze'),wooper:row('bank'),wooper2:row('bank','갈대 연못 둑')},
 violet:{mareep:row('meadow'),mareep3:row('meadow','풀밭의 바람종 곁'),natu:row('ruins'),hoothoot:row('shade'),wooper:row('bank'),unown:row('ruins')},
 ilex:{ledyba:row('flower'),ledyba1:row('glade'),spinarak:row('shade'),hoppip:row('breeze'),hoothoot:row('shade'),heracross:row('roots'),heracross2:row('branches','고목의 나뭇가지 아래'),wooper:row('bank')},
 goldenrod:{ledyba:row('flower'),sunkern:row('flower'),yanma:row('bank'),heracross:row('roots'),heracross2:row('paintedwood','공원 동쪽 그림 울타리'),hoothoot:row('shade'),hoppip:row('meadow')},
 ecruteak:{hoothoot:row('shade'),natu:row('ruins'),murkrow:row('shade'),misdreavus:row('shade'),stantler:row('meadow')},
 whirl:{mareep:row('breeze'),miltank:row('meadow'),shuckle:row('stone'),corsola:row('reef'),chinchou:row('deepwater'),mantine:row('deepwater')},
 mahogany:{noctowl:row('shade'),noctowl2:row('shade','소나무숲 가장자리'),girafarig:row('meadow'),girafarig2:row('training','황토 동쪽 수련터'),swinub1:row('coldground','얼음샛길 앞 서리 낀 흙길'),swinub2:row('coldground','얼음샛길 옆 눈 쌓인 바위터'),wooper:row('shallow'),quagsire:row('shallow'),qwilfish:row('deepwater')},
 blackthorn:{gligar:row('ridge'),teddiursa:row('mountain'),ursaring:row('mountain'),phanpy:row('mountain'),larvitar:row('stone'),pupitar1:row('stone','용의굴 동쪽 돌틈'),pupitar2:row('warmstone','볕에 데워진 동쪽 암벽')},
 ice_path:{'ice-sneasel':row('iceshelter'),'ice-swinub':row('iceground'),'ice-piloswine':row('iceground'),'ice-delibird':row('crystal'),'ice-smoochum':row('iceshelter'),'ice-cleffa':row('crystal'),'ice-ursaring':row('iceshelter')},
 dragon_den:{'den-crobat':row('caveair'),'den-dunsparce':row('cavestone'),'den-shuckle':row('cavestone'),'den-donphan':row('cavestone'),'den-larvitar':row('cavestone'),'den-pupitar':row('cavestone')},
 ruins_alph:{'alph-unown-west':row('ruins'),'alph-unown-east':row('ruins'),'alph-unown-north':row('ruins'),'alph-natu-hall':row('ruins'),'alph-natu-east':row('ruins'),'alph-dunsparce':row('cavestone'),'alph-shuckle':row('cavestone')},
});
export function habitatContext(region,key,fallbackPlace=''){
 const family=String(key).replace(/\d+$/,''),c=contexts[region]?.[key]||contexts[region]?.[family];
 return c?{...c,place:c.place||fallbackPlace,habitatNote:notes[c.habitatType]}:null;
}
// Sanctuary entrances sit just off their approach paths, outside the local
// wildlife's roaming area and the distance at which it can start a battle.
export const BEAST_FIELD_ANCHORS=freeze({243:[-11,-13],244:[-39,-4],245:[14,40]});

export const HABITAT_SURFACE_ZONES=freeze({
 mahogany:[{id:'ice-approach',kind:'frost',center:[59,-24],radius:[9.5,25],strength:.95}],
 wakaba:[{id:'sunny-rocks',kind:'dry',center:[25,1],radius:[5,4.5],strength:.72}],
 blackthorn:[{id:'warm-ledge',kind:'dry',center:[36,-53],radius:[7,5.5],strength:.8},{id:'eastern-stone',kind:'stone',center:[57,-35],radius:[6,5.5],strength:.55}],
 ilex:[{id:'old-tree-floor',kind:'litter',center:[-24,26],radius:[13,8],strength:.42}],
});
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export function habitatSurfaceAt(region,x,z){
 const result={frost:0,dry:0,stone:0,litter:0};
 for(const zone of HABITAT_SURFACE_ZONES[region]||[]){const d=((x-zone.center[0])/zone.radius[0])**2+((z-zone.center[1])/zone.radius[1])**2;result[zone.kind]=Math.max(result[zone.kind],(1-smooth(.35,1.05,d))*zone.strength);}
 return result;
}
const gl=v=>Number.isInteger(v)?v.toFixed(1):String(v);
/** Appended after the original surface shading; no texture or extra pass. */
export function habitatSurfaceGLSL(region,role){
 const zones=HABITAT_SURFACE_ZONES[region];if(!zones||!['ground','verge','path','stone','foliage'].includes(role))return '';
 let code='\nfloat jHFrost=0.0,jHDry=0.0,jHStone=0.0,jHLitter=0.0;\n';
 const names={frost:'jHFrost',dry:'jHDry',stone:'jHStone',litter:'jHLitter'};
 zones.forEach((zone,i)=>{const name=names[zone.kind];code+=`vec2 jHQ${i}=(jP-vec2(${zone.center.map(gl).join(',')}))/vec2(${zone.radius.map(gl).join(',')});\n${name}=max(${name},(1.0-smoothstep(.35,1.05,dot(jHQ${i},jHQ${i})+(jVariation-.5)*.10))*${gl(zone.strength)});\n`;});
 if(role==='ground'||role==='verge')code+=`
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.27,.18)*(.85+jGrain*.18),jHDry*.74);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.27,.24)*(.86+jGrain*.2),jHStone*.70);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.13,.07)*(.88+jGrain*.2),jHLitter*.55);
 float jHSnow=jHFrost*smoothstep(.15,1.4,jShore);
 vec3 jHSnowTone=mix(vec3(.56,.65,.63),vec3(.77,.82,.77),jVariation)*(.95+jGrain*.05);
 float jHSoil=smoothstep(.48,.68,jVariation)*.17;
 diffuseColor.rgb=mix(diffuseColor.rgb,jHSnowTone,jHSnow*(.92-jHSoil));
 jRoughness=mix(jRoughness,.98,jHFrost);
 `;
 else if(role==='path')code+='diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.48,.53,.48),jHFrost*.34);\n';
 else if(role==='stone')code+='diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.74,.70),jHFrost*max(0.0,1.0-johtoSlope)*.62);\n';
 else code+='diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.57,.65,.61),jHFrost*.43);\n';
 return code;
}
