// Entrada do bundle three.js do laboratorio de vegetacao (web3d/lab/foliage-lab.html). Nao toca em three.min.js do jogo.
// Regenerar: cd <dir com `npm i three esbuild --no-save`> && cp web3d/vendor/three-lab-entry.js . &&
//   ./node_modules/.bin/esbuild three-lab-entry.js --bundle --minify --format=iife --global-name=THREE --target=es2019 --legal-comments=none --outfile=<repo>/web3d/vendor/three-lab.min.js
export {
  Scene, PerspectiveCamera, WebGLRenderer, Color, Fog, Group, Mesh, InstancedMesh, BufferGeometry, BufferAttribute, InstancedBufferAttribute,
  PlaneGeometry, CircleGeometry, CylinderGeometry, SphereGeometry, CapsuleGeometry, RingGeometry, BoxGeometry,
  MeshLambertMaterial, MeshBasicMaterial, ShaderMaterial, Points, HemisphereLight, DirectionalLight,
  Vector3, Vector4, Matrix4, Quaternion, Euler, Sphere, Object3D, Float32BufferAttribute,
  AdditiveBlending, DoubleSide, FrontSide, MathUtils, REVISION, SRGBColorSpace, ACESFilmicToneMapping, FogExp2, PCFSoftShadowMap
} from 'three';
