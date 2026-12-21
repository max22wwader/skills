// Entrada do bundle three.js do jogo (tree-shaken). Une os exports do jogo e das bibliotecas web3d/lib (vegetação, criaturas, capa).
// Regenerar: ver scripts/build-web3d.js (cabeçalho).
export {
  ACESFilmicToneMapping, AdditiveBlending, BackSide, Bone, BoxGeometry, BufferAttribute,
  BufferGeometry, CanvasTexture, CapsuleGeometry, CircleGeometry, Color, ConeGeometry,
  CylinderGeometry, DirectionalLight, DodecahedronGeometry, DoubleSide, Euler, Float32BufferAttribute,
  Fog, FogExp2, FrontSide, Group, HemisphereLight, IcosahedronGeometry,
  InstancedBufferAttribute, InstancedMesh, LineBasicMaterial, LineSegments, MathUtils, Matrix4,
  Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, OctahedronGeometry, PCFSoftShadowMap,
  PerspectiveCamera, PlaneGeometry, PointLight, Points, Quaternion, REVISION,
  RepeatWrapping, RingGeometry, SRGBColorSpace, Scene, ShaderMaterial, Skeleton,
  SkinnedMesh, Sphere, SphereGeometry, TetrahedronGeometry, TorusGeometry, Uint16BufferAttribute,
  Box3, Vector2, Vector3, Vector4, WebGLRenderer, DataTexture, LinearFilter, ClampToEdgeWrapping, RGBAFormat, UniformsLib,
  WebGLRenderTarget, NearestFilter, // pixel art (rodada 13): cena em resolução baixa + passe de paleta
} from 'three';
export { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
