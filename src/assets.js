import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const loader = new GLTFLoader();

function prepGLB(gltf) {
  const root = gltf.scene;
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  return root;
}

export async function loadBlenderModels() {
  const load = (url) =>
    new Promise((resolve) => {
      loader.load(
        url,
        (gltf) => resolve(prepGLB(gltf)),
        undefined,
        () => resolve(null)
      );
    });

  const [player, merchant, worm, pistol] = await Promise.all([
    load('./models/player.glb'),
    load('./models/merchant.glb'),
    load('./models/worm.glb'),
    load('./models/pistol.glb'),
  ]);

  return { player, merchant, worm, pistol };
}
