import * as THREE from 'three';

/** Illustrative Sun avoidance: +Z optics 100° from the Sun, with the projected
 * sunward direction along +Y (the authored Webb/Roman shield normal). */
export function sunSafeAttitude(position:THREE.Vector3,sun:THREE.Vector3){
  const towardSun=sun.clone().sub(position);
  if(towardSun.lengthSq()<1e-30)return new THREE.Quaternion();
  towardSun.normalize();
  const pole=Math.abs(towardSun.y)<.95?new THREE.Vector3(0,1,0):new THREE.Vector3(0,0,1);
  const transverse=pole.addScaledVector(towardSun,-pole.dot(towardSun)).normalize();
  const angle=100*Math.PI/180;
  const z=transverse.multiplyScalar(Math.sin(angle)).addScaledVector(towardSun,Math.cos(angle)).normalize();
  const y=towardSun.clone().addScaledVector(z,-towardSun.dot(z)).normalize();
  const x=y.clone().cross(z).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
}
