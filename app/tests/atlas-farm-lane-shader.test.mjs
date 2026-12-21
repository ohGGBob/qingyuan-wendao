import assert from 'node:assert/strict';
import {test} from 'node:test';
import {MeshLambertMaterial,ShaderLib} from 'three';
import {configureAtlasLand} from '../src/world/atlas/AtlasMaterials.js';

test('越国行旅 injects a legal float name where the farm trail gets its packed-earth tone',()=>{
 const mat=new MeshLambertMaterial();
 const materialShader={...ShaderLib.lambert,uniforms:{...ShaderLib.lambert.uniforms}};
 configureAtlasLand(mat);
 mat.onBeforeCompile(materialShader);
 // Inspect only the assembled farm-lane block. Comments elsewhere may
 // quite reasonably say "packed earth".
 const fragment=materialShader.fragmentShader.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,'');
 const lane=fragment.match(/if\(byLane>\.001\)\{([^}]+)\}/)?.[1];
 assert.ok(lane,'farm-lane GLSL was injected');
 assert.ok(!/\bfloat\s+packed\s*=/.test(lane),'GLSL ES reserves the variable name "packed"');
 const factor=lane.match(/\bfloat\s+([A-Za-z_][\w]*)\s*=\s*1\.041-rut\*\.36/)?.[1];
 assert.ok(factor,'packed-earth tonal math stays in the farm-lane branch');
 assert.ok(lane.includes('tamped=atlasBase*'+factor+';'),'the float is used as the existing trail multiplier');
});
