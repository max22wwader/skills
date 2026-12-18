// Entrada do bundle three.js do laboratório de criaturas/capa (inclui Bone, Skeleton, SkinnedMesh). Independente de three-entry.js.
// Regenerar: cd /tmp/t3 && npm i three esbuild --no-save && cp <repo>/web3d/vendor/three-lab2-entry.js . &&
//   ./node_modules/.bin/esbuild three-lab2-entry.js --bundle --minify --format=iife --global-name=THREE --target=es2019 --legal-comments=none --outfile=<repo>/web3d/vendor/three-lab2.min.js
export {
  Scene, PerspectiveCamera, WebGLRenderer, Color, Fog, Group, Mesh, BufferGeometry, BufferAttribute, Float32BufferAttribute, Uint16BufferAttribute,
  Bone, Skeleton, SkinnedMesh, PlaneGeometry, CircleGeometry, BoxGeometry, CylinderGeometry, ConeGeometry, SphereGeometry, CapsuleGeometry,
  MeshLambertMaterial, MeshBasicMaterial, HemisphereLight, DirectionalLight, Vector3, Matrix4, Quaternion, Euler, Object3D,
  DoubleSide, FrontSide, CanvasTexture, IcosahedronGeometry, MathUtils, REVISION, PCFSoftShadowMap, SRGBColorSpace, LineSegments, LineBasicMaterial,
} from 'three';
