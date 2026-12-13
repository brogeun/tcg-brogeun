import {buildLegendSet} from './legend-set.mjs';

export const LEGEND_WORLDS=Object.freeze({
  243:{name:'라이코',place:'뇌명의 협곡',detail:'현무암 기둥 사이로 번개가 떨어지는 고원',sky:0x57557e,horizon:0xd5b893,ground:0x70604c,edge:0x383448,glow:0xffdf60,radius:14},
  244:{name:'엔테이',place:'잿불 분화구',detail:'용암 두 줄기가 갈라놓은 검은 화산 분지',sky:0x663a45,horizon:0xf39464,ground:0x5c4540,edge:0x342b34,glow:0xff9251,radius:13},
  245:{name:'스이쿤',place:'수경의 호수',detail:'갈대와 흰 폭포가 감싸는 맑은 모래톱',sky:0x73bbd0,horizon:0xd9edd2,ground:0xabbc95,edge:0x527b76,glow:0x9df7ee,radius:12},
  249:{name:'루기아',place:'심해의 공명굴',detail:'돌아가는 물살 너머로 푸른 결정이 자라는 석굴',sky:0x142839,horizon:0x3d8096,ground:0x506e79,edge:0x263a51,glow:0x70e3ef,radius:13},
  250:{name:'칠색조',place:'칠채의 천공루',detail:'구름 위 붉은 누각과 금빛 지붕을 잇는 마루',sky:0xee9c84,horizon:0xffe6b4,ground:0xa66a49,edge:0x74422e,glow:0xffe39c,radius:13},
  251:{name:'세레비',place:'시간뿌리 사당',detail:'오래된 뿌리 사이로 빛이 드는 숲속의 사당',sky:0x385f54,horizon:0xabce94,ground:0x789454,edge:0x485f3e,glow:0xd2f28c,radius:12}
});

export function buildLegendWorld(id){
 const spec=LEGEND_WORLDS[id];
 if(!spec)throw Error('전설의 서식지를 찾을 수 없습니다.');
 return buildLegendSet(Number(id),spec);
}
