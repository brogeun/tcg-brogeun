// Building colours are independent of terrain colours and placement randomness.
// Roof variants retain each town's local character without changing its layout.
const REGIONS=Object.freeze({
 wakaba:{wall:0xf0eee3,wood:0x946747,trim:0xe7e7d7,stone:0x899895,roof:[0x356c70,0x497a67],glass:0x91bfc1,dark:0x304544},
 violet:{wall:0xefeee7,wood:0x856348,trim:0xe4e5e0,stone:0x929ca7,roof:[0x66657f,0x77738e],glass:0x95bdc8,dark:0x393e50},
 azalea:{wall:0xece9dc,wood:0x996746,trim:0xdccdaf,stone:0x929a8c,roof:[0x3f6655,0x57775a],glass:0x91b9ad,dark:0x334a3e},
 goldenrod:{wall:0xf0ece2,wood:0x8d6145,trim:0xe1d4b8,stone:0x9a9e9b,roof:[0x42696b,0x55777a],glass:0x9bc8c9,dark:0x35474b},
 ecruteak:{wall:0xede8dc,wood:0x875b40,trim:0xc8ad85,stone:0x898e88,roof:[0x495959,0x5a655e],glass:0x9cb7b0,dark:0x37413a},
 olivine:{wall:0xeff0e8,wood:0x8d694c,trim:0xe1e6df,stone:0x9ca7a8,roof:[0x426d79,0x597c81],glass:0x9bcbd1,dark:0x324b54},
 mahogany:{wall:0xeae8dc,wood:0x976543,trim:0xd5c4a4,stone:0x929c99,roof:[0x41696a,0x597972],glass:0x94bbbd,dark:0x314745},
 blackthorn:{wall:0xe6ece9,wood:0x80694f,trim:0xcddcda,stone:0x86999e,roof:[0x465f72,0x5b7780],glass:0x9bc3d1,dark:0x30434e},
});

export function buildingPalette(kind='house',region='wakaba',seed=0){
 const local=REGIONS[region]||REGIONS.wakaba;
 const palette={...local,roof:local.roof[Math.abs(Math.trunc(Number(seed)||0))%local.roof.length]};
 if(kind==='center')return {...palette,wall:0xf2f3ed,wood:0x8c6553,trim:0xeee9dc,stone:0x9ca7a4,roof:region==='violet'?0xad5968:region==='ecruteak'?0xa15a4c:0xb75d50,glass:0x9ccad0,dark:0x3a4c50};
 if(kind==='shop')return {...palette,wall:0xe4e7df,wood:0x946645,trim:0xe1d2ac,stone:0x8e9c98,roof:region==='violet'?0x6a7c69:0x718260,glass:0xa0ced0,dark:0x334b4a};
 if(kind==='gym')return {...palette,wall:region==='blackthorn'?0x718998:0x7d9199,wood:0x665949,trim:0xd6dcd6,stone:0x526871,roof:region==='blackthorn'?0x3b5c75:0x466e7c,glass:0x9cc3ca,dark:0x293c48};
 if(kind==='lab')return {...palette,wall:0xeaf1ed,wood:0x87694f,trim:0xd8e4de,stone:0x91a8a4,roof:0x397d78,glass:0xa6d6d1,dark:0x314e50};
 if(kind==='radio')return {...palette,wall:0xc8d3cf,wood:0x6d6960,trim:0xebe6d9,stone:0x758a8b,roof:0x465e65,glass:0x8abec5,dark:0x30444b};
 if(kind==='artisan')return {...palette,wall:0xe1dccb,wood:0xa06b43,trim:0xcda77c,stone:0x86978a,roof:0x526654,glass:0x8ab6aa,dark:0x3d493b};
 if(kind==='hall')return {...palette,wall:0xebe5d6,wood:0x895337,trim:0xcfad7c,stone:0x92968b,roof:0x4a5958,glass:0x9bb4a9,dark:0x3b4035};
 return palette;
}
