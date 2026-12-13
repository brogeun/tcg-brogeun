import {PokemonResources} from '../../src/pokemon.mjs';

export class JohtoModels extends PokemonResources {
  async _load(id){
    const record=await super._load(id);
    if(id===249||id===250){
      const {info}=record,air=info.animations.find(n=>n.endsWith('.air_idle'));
      if(air)record.info={...info,clips:{...info.clips,idle:air,battle:air,walk:info.animations.find(n=>n.endsWith('.air_fly'))||air}};
      if(id===250){
        // The air base hides the folded feather meshes. The authored ground pose
        // normally starts at rest scale, so restore those meshes when layered over flight.
        const ground=info.animations.find(n=>n.endsWith('.ground_idle'));
        const clip=record.animations[ground];
        if(clip){
          const unit=[1,1,1];
          const bones=clip.bones.map(channel=>channel.name==='wing_folded_left'||channel.name==='wing_folded_right'?
            {...channel,scale:channel.scale??(()=>unit)}:channel);
          record.animations={...record.animations,[ground]:{...clip,bones}};
        }
      }
    }
    return record;
  }
}
