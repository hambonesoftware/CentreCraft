// The two positions of the sun. The sky panoramas are painted for exactly these,
// so run scripts/bake-sky.mjs again after changing a direction.
// +X is east, +Z is south. Morning light reaches the east and south fronts.
const unit=([x,y,z])=>{const l=Math.hypot(x,y,z);return [x/l,y/l,z/l];};
export const SUN={
 day:{dir:unit([.64,.50,.60]),low:0,color:0xffd9ae,power:5.2,haze:0xcdd3d2,glow:0xf3dcb8,ambient:.62,exposure:1.0},
 sunset:{dir:unit([-.84,.205,.50]),low:1,color:0xff9d55,power:5.0,haze:0xd9ab8c,glow:0xffbd77,ambient:1.15,exposure:1.12}
};
