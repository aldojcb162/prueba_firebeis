import * as THREE from './three.module.min.js';
import { GLTFLoader } from './GLTFLoader.js';
import { DRACOLoader } from './DRACOLoader.js';

// ==========================================
// Desestructuración
// ==========================================
const {
    Scene,
    Group,
    PerspectiveCamera,
    OrthographicCamera,
    WebGLRenderer,
    PlaneGeometry,
    BoxGeometry,
    CylinderGeometry,
    MeshStandardMaterial,
    MeshBasicMaterial,
    Mesh,
    AmbientLight,
    DirectionalLight,
    PointLight,
    Color,
    TextureLoader,
    LoadingManager,
    RepeatWrapping,
    DoubleSide,
    FrontSide,
    Box3,
    Vector2,
    Vector3,
    Raycaster,
    SRGBColorSpace,
    ACESFilmicToneMapping,
    PCFShadowMap
} = THREE;

// ==========================================
// Variables globales
// ==========================================
let scene, renderer;
let perspectiveCamera, orthographicCamera, activeCamera;
let container, width, height;

// Luces
let ambientLight, directionalLight, luzHorno, luzArmado;

const pisoY = 0;

// ==========================================
// ESTACIONES DE TRABAJO
// ==========================================
const ESTACIONES = [
    {
        id: 'armado',
        pos: [0, 0, -0.3], top: 0.9, radioHitbox: [1.9, 1.1, 1.1],
        nombre: 'Mesa de Armado',
        icono: 'bi-egg-fried',
        descripcion: 'El centro de todo el armado: aquí se estira la masa, se agrega salsa y queso, y se colocan los ingredientes en el orden correcto.'
    },
    {
        id: 'horno',
        pos: [-3.15, 1.0, -2.55], top: 1.85, radioHitbox: [2.0, 2.0, 1.2],
        nombre: 'Horno de Cocción',
        icono: 'bi-fire',
        descripcion: 'Aquí se hornea la pizza ya armada.'
    },
    {
        id: 'heladera',
        pos: [3.6, 1.0, -2.4], top: 1.0, radioHitbox: [1.3, 2.1, 1.1],
        nombre: 'Cámara Fría',
        icono: 'bi-thermometer-snow',
        descripcion: 'Guarda la masa, el queso y demás ingredientes perecederos.'
    },
    {
        id: 'campana',
        pos: [-3.15, 2.55, -2.55], top: 2.55, radioHitbox: [2.2, 0.9, 1.3],
        nombre: 'Campana Extractora',
        icono: 'bi-wind',
        descripcion: 'Extrae el humo y el calor que genera el horno.'
    },
    {
        id: 'lavado',
        pos: [1.5, 1.0, -2.55], top: 0.95, radioHitbox: [1.5, 1.1, 1.0],
        nombre: 'Zona de Lavado',
        icono: 'bi-droplet-fill',
        descripcion: 'Aquí se lavan charolas, utensilios y las manos.'
    },
    {
        id: 'pase',
        pos: [0, 0, 1.9], top: 0.9, radioHitbox: [1.7, 1.1, 0.9],
        nombre: 'Mostrador de Pase',
        icono: 'bi-box-seam',
        descripcion: 'Aquí se cortan, empacan y despachan las pizzas terminadas.'
    },
    {
        id: 'estanteria',
        pos: [4.15, 1.7, 0], top: 1.7, radioHitbox: [0.7, 1.6, 2.6],
        nombre: 'Estantería de Insumos',
        icono: 'bi-archive',
        descripcion: 'Almacena ingredientes secos y de uso frecuente.'
    },
    {
        id: 'recepcion',
        pos: [-3.7, 0.6, 1.7], top: 1.2, radioHitbox: [1.3, 1.4, 1.3],
        nombre: 'Recepción y Almacenamiento',
        icono: 'bi-truck',
        descripcion: 'Zona donde llegan las cajas de pizza y otros insumos.'
    }
];

let hitboxes = [];

// ==========================================
// CÁMARA ORBITAL MANUAL
// ==========================================
const VISTA_GENERAL = { pos: new Vector3(-3.4, 3.3, 5.4), target: new Vector3(0, 1, -0.3) };

let orbitTarget = VISTA_GENERAL.target.clone();
let orbitTheta = 0;
let orbitPhi = 1.15;
let orbitRadius = 6;
const radioMin = 0.8, radioMax = 14;

let arrastrando = false;
let ultimoPointer = { x: 0, y: 0 };
let pointerDownPos = { x: 0, y: 0 };

let camAnim = null;

const raycaster = new Raycaster();
const puntero2D = new Vector2();

function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
}

// ==========================================
// Carga con progreso
// ==========================================
const manager = new LoadingManager();
let loadingEl, loadingBarEl, loadingTextEl;

manager.onProgress = (url, loaded, total) => {
    if (!loadingBarEl) return;
    const pct = total ? Math.round((loaded / total) * 100) : 0;
    loadingBarEl.style.width = pct + '%';
};
manager.onError = (url) => {
    if (loadingTextEl) loadingTextEl.textContent = 'No se pudo cargar un recurso: ' + url.split('/').pop();
    console.warn('[game3d] no se pudo cargar:', url);
};
manager.onLoad = () => {
    if (loadingEl) loadingEl.style.display = 'none';
};

// ==========================================
// Inicialización
// ==========================================
function init() {
    container = document.getElementById("scene-container");
    width = container.clientWidth;
    height = container.clientHeight;

    loadingEl = document.createElement('div');
    loadingEl.className = 'scene-loading';
    loadingEl.innerHTML = `
        <div class="scene-loading-label">Cargando cocina 3D…</div>
        <div class="scene-loading-track"><div class="scene-loading-fill"></div></div>
    `;
    container.appendChild(loadingEl);
    loadingBarEl = loadingEl.querySelector('.scene-loading-fill');
    loadingTextEl = loadingEl.querySelector('.scene-loading-label');

    scene = new Scene();
    scene.background = new Color(0x0a0a0a);
    scene.fog = new THREE.Fog(0x0a0a0a, 6, 20);

    renderer = new WebGLRenderer({ antialias: true });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap; // <-- Advertencia de consola arreglada aquí
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    perspectiveCamera = new PerspectiveCamera(56, width / height, 0.05, 200);
    perspectiveCamera.position.copy(VISTA_GENERAL.pos);
    perspectiveCamera.lookAt(VISTA_GENERAL.target);

    const frustumSize = 6;
    const aspect = width / height;
    orthographicCamera = new OrthographicCamera(
        -frustumSize * aspect / 2, frustumSize * aspect / 2,
        frustumSize / 2, -frustumSize / 2, 0.05, 200
    );
    orthographicCamera.position.copy(perspectiveCamera.position);
    orthographicCamera.lookAt(VISTA_GENERAL.target);

    activeCamera = perspectiveCamera;
    sincronizarCamaraDesdeVista(VISTA_GENERAL.pos, VISTA_GENERAL.target);

    ambientLight = new THREE.HemisphereLight(0xfff3df, 0x2a2420, 0.55);
    scene.add(ambientLight);

    directionalLight = new DirectionalLight(0xfff3df, 1.05);
    directionalLight.position.set(3, 6, 4);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.set(2048, 2048);
    directionalLight.shadow.camera.left = -6;
    directionalLight.shadow.camera.right = 6;
    directionalLight.shadow.camera.top = 6;
    directionalLight.shadow.camera.bottom = -6;
    directionalLight.shadow.camera.far = 20;
    directionalLight.shadow.bias = -0.0004;
    scene.add(directionalLight);

    luzHorno = new PointLight(0xff7a3d, 5, 5, 2);
    luzHorno.position.set(-3.15, 1.5, -2.1);
    scene.add(luzHorno);

    luzArmado = new PointLight(0xffe3b0, 4.5, 5, 2);
    luzArmado.position.set(0, 2.4, -0.1);
    luzArmado.castShadow = true;
    scene.add(luzArmado);

    const luzPase = new PointLight(0xffe3b0, 3.5, 4.5, 2);
    luzPase.position.set(0, 2.4, 1.9);
    scene.add(luzPase);

    [-2.4, 0, 2.4].forEach(x => {
        [-2.2, 0.3, 2.2].forEach(z => {
            const panel = new Mesh(
                new BoxGeometry(0.7, 0.04, 0.7),
                new MeshStandardMaterial({ color: 0xfff6df, emissive: 0xfff0cf, emissiveIntensity: 1.1 })
            );
            panel.position.set(x, 3.15, z);
            scene.add(panel);
            const luzTecho = new PointLight(0xfff0d8, 1.4, 3.5, 2);
            luzTecho.position.set(x, 3.0, z);
            scene.add(luzTecho);
        });
    });

    construirCocina();
    crearHitboxesEstaciones();

    const dracoLoader = new DRACOLoader(manager);
    dracoLoader.setDecoderPath('../../js/draco/');
    const gltfLoader = new GLTFLoader(manager);
    gltfLoader.setDRACOLoader(dracoLoader);
    
    cargarUtensiliosPizza(gltfLoader);
    cargarPepperoni(gltfLoader);
    cargarQueso(gltfLoader);
    cargarPiezasCocina(gltfLoader);
    cargarModelosReales(gltfLoader);

    window.addEventListener("resize", onWindowResize, false);
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });
}

// ==========================================
// CONSTRUCCIÓN DE LA COCINA
// ==========================================
function construirCocina() {
    const texLoader = new TextureLoader(manager);
    const pisoTex = texLoader.load('../../images/piso_cocina.jpeg');
    pisoTex.wrapS = pisoTex.wrapT = RepeatWrapping;
    pisoTex.repeat.set(5, 4);
    pisoTex.colorSpace = SRGBColorSpace;

    const matAcero = new MeshStandardMaterial({ color: 0xbfc5c9, metalness: 0.75, roughness: 0.28 });
    const matAceroOscuro = new MeshStandardMaterial({ color: 0x565d61, metalness: 0.7, roughness: 0.35 });
    const matEncimera = new MeshStandardMaterial({ color: 0x2a2622, roughness: 0.45, metalness: 0.1 });
    const matPared = new MeshStandardMaterial({ color: 0xd8d3c6, roughness: 0.9 });
    const matTecho = new MeshStandardMaterial({ color: 0x1c1a17, roughness: 0.85 });
    const matPiso = new MeshStandardMaterial({ map: pisoTex, roughness: 0.85, metalness: 0.05 });
    const matNegro = new MeshStandardMaterial({ color: 0x161513, roughness: 0.6, metalness: 0.2 });
    const matMadera = new MeshStandardMaterial({ color: 0xb07a45, roughness: 0.65 });
    const matVidrio = new MeshStandardMaterial({ color: 0xbfe3e0, roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.35 });
    const matEtiquetaRoja = new MeshStandardMaterial({ color: 0xc0392b, roughness: 0.6 });

    const piso = new Mesh(new PlaneGeometry(9.6, 6.4), matPiso);
    piso.rotation.x = -Math.PI / 2;
    piso.receiveShadow = true;
    scene.add(piso);

    const techo = new Mesh(new PlaneGeometry(9.6, 6.4), matTecho);
    techo.position.y = 3.2;
    techo.rotation.x = Math.PI / 2;
    scene.add(techo);

    const paredFondo = new Mesh(new PlaneGeometry(9.6, 3.2), matPared);
    paredFondo.position.set(0, 1.6, -3.2);
    paredFondo.receiveShadow = true;
    scene.add(paredFondo);

    const paredIzq = new Mesh(new PlaneGeometry(6.4, 3.2), matPared);
    paredIzq.position.set(-4.8, 1.6, 0);
    paredIzq.rotation.y = Math.PI / 2;
    paredIzq.receiveShadow = true;
    scene.add(paredIzq);

    const paredDer = new Mesh(new PlaneGeometry(6.4, 3.2), matPared);
    paredDer.position.set(4.8, 1.6, 0);
    paredDer.rotation.y = -Math.PI / 2;
    paredDer.receiveShadow = true;
    scene.add(paredDer);

    const zocalo = new Mesh(new BoxGeometry(9.6, 0.9, 0.04), matAceroOscuro);
    zocalo.position.set(0, 0.45, -3.18);
    scene.add(zocalo);
    const zocaloIzq = new Mesh(new BoxGeometry(6.4, 0.9, 0.04), matAceroOscuro);
    zocaloIzq.rotation.y = Math.PI / 2;
    zocaloIzq.position.set(-4.78, 0.45, 0);
    scene.add(zocaloIzq);
    const zocaloDer = new Mesh(new BoxGeometry(6.4, 0.9, 0.04), matAceroOscuro);
    zocaloDer.rotation.y = -Math.PI / 2;
    zocaloDer.position.set(4.78, 0.45, 0);
    scene.add(zocaloDer);

    const extintorCuerpo = new Mesh(new CylinderGeometry(0.08, 0.09, 0.42, 14), matEtiquetaRoja);
    extintorCuerpo.position.set(-4.5, 0.36, -2.85);
    extintorCuerpo.castShadow = true;
    scene.add(extintorCuerpo);
    const extintorCabeza = new Mesh(new CylinderGeometry(0.05, 0.06, 0.08, 14), matAceroOscuro);
    extintorCabeza.position.set(-4.5, 0.6, -2.85);
    scene.add(extintorCabeza);

    const tapeteAntifatiga = new Mesh(new PlaneGeometry(1.3, 0.7), new MeshStandardMaterial({ color: 0x2f2b26, roughness: 0.95 }));
    tapeteAntifatiga.rotation.x = -Math.PI / 2;
    tapeteAntifatiga.position.set(ESTACIONES[4].pos[0], 0.005, -2.05);
    scene.add(tapeteAntifatiga);

    const armado = ESTACIONES[0];
    const islaBase = new Mesh(new BoxGeometry(1.7, armado.top - 0.06, 0.95), matEncimera);
    islaBase.position.set(armado.pos[0], (armado.top - 0.06) / 2, armado.pos[2]);
    islaBase.castShadow = true; islaBase.receiveShadow = true;
    scene.add(islaBase);

    const islaTope = new Mesh(new BoxGeometry(1.8, 0.06, 1.05), matAcero);
    islaTope.position.set(armado.pos[0], armado.top, armado.pos[2]);
    islaTope.castShadow = true;
    scene.add(islaTope);

    const campana = ESTACIONES[3];
    const campanaDucto = new Mesh(new BoxGeometry(0.5, 1.0, 0.5), matAceroOscuro);
    campanaDucto.position.set(campana.pos[0], 2.9, campana.pos[2]);
    scene.add(campanaDucto);

    const estanteria = ESTACIONES[6];
    for (let i = 0; i < 3; i++) {
        const repisa = new Mesh(new BoxGeometry(0.35, 0.04, 2.4), matMadera);
        repisa.position.set(estanteria.pos[0], 0.9 + i * 0.65, estanteria.pos[2]);
        repisa.castShadow = true;
        scene.add(repisa);
        for (let j = 0; j < 4; j++) {
            const boteEst = new Mesh(new CylinderGeometry(0.13, 0.13, 0.28, 14), matAcero);
            boteEst.position.set(estanteria.pos[0], 0.9 + i * 0.65 + 0.16, estanteria.pos[2] - 0.9 + j * 0.6);
            boteEst.castShadow = true;
            scene.add(boteEst);
        }
    }

    const pase = ESTACIONES[5];
    const paseBase = new Mesh(new BoxGeometry(1.6, pase.top - 0.05, 0.85), matEncimera);
    paseBase.position.set(pase.pos[0], (pase.top - 0.05) / 2, pase.pos[2]);
    paseBase.castShadow = true; paseBase.receiveShadow = true;
    scene.add(paseBase);

    const paseTope = new Mesh(new BoxGeometry(1.7, 0.05, 0.95), matAcero);
    paseTope.position.set(pase.pos[0], pase.top, pase.pos[2]);
    paseTope.castShadow = true;
    scene.add(paseTope);

    const recepcion = ESTACIONES[7];
    const tarima = new Mesh(new BoxGeometry(1.3, 0.12, 1.3), matMadera);
    tarima.position.set(recepcion.pos[0], 0.06, recepcion.pos[2]);
    tarima.castShadow = true;
    scene.add(tarima);

    [[armado.pos[0], armado.pos[2]], [pase.pos[0], pase.pos[2]]].forEach(([x, z]) => {
        const cable = new Mesh(new CylinderGeometry(0.015, 0.015, 1.0, 8), matNegro);
        cable.position.set(x, 2.7, z);
        scene.add(cable);
        const pantalla = new Mesh(new CylinderGeometry(0.08, 0.32, 0.32, 16), matAceroOscuro);
        pantalla.position.set(x, 2.18, z);
        pantalla.castShadow = true;
        scene.add(pantalla);
    });

    const ventana = new Mesh(new BoxGeometry(1.2, 0.9, 0.03), matVidrio);
    ventana.position.set(2.6, 1.8, -3.17);
    scene.add(ventana);
    const marcoVentana = new Mesh(new BoxGeometry(1.32, 1.02, 0.05), matAceroOscuro);
    marcoVentana.position.set(2.6, 1.8, -3.19);
    scene.add(marcoVentana);
}

// ==========================================
// UTENSILIOS Y PIZZAS
// ==========================================
function crearTextura(ruta, srgb = true) {
    const t = new TextureLoader(manager).load(ruta);
    t.flipY = false;
    if (srgb) t.colorSpace = SRGBColorSpace;
    return t;
}

function crearMaterial(map, opts = {}) {
    return new MeshStandardMaterial({
        map,
        roughness: opts.roughness ?? 0.7,
        metalness: opts.metalness ?? 0,
        alphaTest: opts.alphaTest ?? 0,
        side: opts.doubleSide ? DoubleSide : FrontSide
    });
}

const TEX = {
    pizza: '../../recursos/texturas/pizza_text.jpg',
    pizza2: '../../recursos/texturas/pizza2_text.jpg',
    pizza3: '../../recursos/texturas/pizza3_text.png',
    prepizza: '../../recursos/texturas/prepizza_text.jpg',
    spatula: '../../recursos/texturas/spatula-tex.jpg',
    peel: '../../recursos/texturas/pizzapeel-tex.png',
    plate: '../../recursos/texturas/woodenplate-text.jpg'
};

const MATERIALES_PROPS = {
    prepizza: crearMaterial(crearTextura(TEX.prepizza), { roughness: 0.9 }),
    pizza1: crearMaterial(crearTextura(TEX.pizza), { roughness: 0.55 }),
    pizza2: crearMaterial(crearTextura(TEX.pizza2), { roughness: 0.55 }),
    pizza3: crearMaterial(crearTextura(TEX.pizza3), { roughness: 0.55 }),
    spatula: crearMaterial(crearTextura(TEX.spatula), { roughness: 0.45, metalness: 0.15 }),
    pizza_peel: crearMaterial(crearTextura(TEX.peel), { roughness: 0.8, alphaTest: 0.5, doubleSide: true }),
    woodenplate: crearMaterial(crearTextura(TEX.plate), { roughness: 0.75 }),
    woodenplate_small: crearMaterial(crearTextura(TEX.plate), { roughness: 0.75 })
};

function normalizarModelo(gltfScene, targetSize, eje = 'max', escalaManual = null) {
    const modelo = gltfScene.clone(true);
    modelo.updateMatrixWorld(true);
    const caja = new Box3().setFromObject(modelo);
    const tam = new Vector3(); caja.getSize(tam);
    const centro = new Vector3(); caja.getCenter(centro);

    let escala = escalaManual;
    if (escala == null) {
        let dim;
        if (eje === 'y') dim = tam.y;
        else if (eje === 'x') dim = tam.x;
        else if (eje === 'z') dim = tam.z;
        else dim = Math.max(tam.x, tam.y, tam.z);
        escala = targetSize / (dim || 1);
    }

    modelo.position.set(-centro.x, -caja.min.y, -centro.z);

    const wrapper = new Group();
    wrapper.add(modelo);
    wrapper.scale.setScalar(escala);

    wrapper.traverse(o => {
        if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    });
    return wrapper;
}

function normalizarProp(nodoOrigen, targetSize, material = null) {
    const mesh = nodoOrigen.clone();
    mesh.updateMatrix();
    const geo = mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrix);
    geo.computeBoundingBox();
    const box = geo.boundingBox;
    const size = new Vector3(); box.getSize(size);
    const centro = new Vector3(); box.getCenter(centro);

    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const escala = targetSize / maxDim;

    geo.translate(-centro.x, -box.min.y, -centro.z);
    geo.scale(escala, escala, escala);

    const salida = new Mesh(geo, material || mesh.material);
    salida.castShadow = true;
    salida.receiveShadow = true;
    return salida;
}

function cargarUtensiliosPizza(gltfLoader) {
    gltfLoader.load('../../recursos/foodpack.gltf', (gltf) => {
        const origen = gltf.scene;
        const specs = [
            ['prepizza', 0.30, MATERIALES_PROPS.prepizza],
            ['pizza1', 0.32, MATERIALES_PROPS.pizza1],
            ['pizza2', 0.32, MATERIALES_PROPS.pizza2],
            ['pizza3', 0.32, MATERIALES_PROPS.pizza3],
            ['spatula', 0.34, MATERIALES_PROPS.spatula],
            ['pizza_peel', 0.62, MATERIALES_PROPS.pizza_peel],
            ['woodenplate', 0.42, MATERIALES_PROPS.woodenplate],
            ['woodenplate_small', 0.22, MATERIALES_PROPS.woodenplate_small]
        ];

        const props = {};
        specs.forEach(([nombre, tam, mat]) => {
            const nodo = origen.getObjectByName(nombre);
            if (nodo && nodo.isMesh) {
                props[nombre] = normalizarProp(nodo, tam, mat);
            }
        });

        armarEstacionDePizza(props);
    });
}

let grupoArmadoRef = null;
let pepperoniListos = null;
let pepperoniColocados = false;

function armarEstacionDePizza(props) {
    const armado = ESTACIONES[0];
    const grupo = new Group();
    grupo.position.set(armado.pos[0], armado.top, armado.pos[2]);

    if (props.woodenplate) {
        props.woodenplate.position.set(-0.35, 0, 0.12);
        props.woodenplate.rotation.y = 0.15;
        grupo.add(props.woodenplate);
        if (props.prepizza) {
            props.prepizza.position.set(-0.35, 0.02, 0.12);
            grupo.add(props.prepizza);
        }
    } else if (props.prepizza) {
        props.prepizza.position.set(-0.35, 0, 0.12);
        grupo.add(props.prepizza);
    }

    if (props.spatula) {
        props.spatula.position.set(0.5, 0.015, 0.18);
        props.spatula.rotation.set(0, -0.35, 0);
        grupo.add(props.spatula);
    }
    if (props.pizza_peel) {
        props.pizza_peel.position.set(0.4, 0.015, -0.22);
        props.pizza_peel.rotation.set(0, 0.5, 0);
        grupo.add(props.pizza_peel);
    }
    if (props.woodenplate_small) {
        props.woodenplate_small.position.set(-0.65, 0, -0.22);
        grupo.add(props.woodenplate_small);
    }
    
    scene.add(grupo);
    grupoArmadoRef = grupo;
    intentarAgregarPepperoni();
}

function cargarPepperoni(gltfLoader) {
    gltfLoader.load('../../recursos/pepperoni.glb', (gltf) => {
        const nodo = gltf.scene.getObjectByProperty('isMesh', true);
        if (!nodo) return;

        const posiciones = [
            [0, 0, 0], [0.06, 0, 0.03], [-0.05, 0, 0.05],
            [0.03, 0, -0.06], [-0.06, 0, -0.03], [0.01, 0, 0.08]
        ];
        pepperoniListos = posiciones.map(([x, , z], i) => {
            const rodaja = normalizarProp(nodo, 0.065);
            rodaja.position.set(x, 0, z);
            rodaja.rotation.y = i * 1.1;
            return rodaja;
        });
        intentarAgregarPepperoni();
    });
}

let quesoListo = null;

function cargarQueso(gltfLoader) {
    gltfLoader.load('../../recursos/shredded_cheese_melted.glb', (gltf) => {
        const nodo = gltf.scene.getObjectByProperty('isMesh', true);
        if (!nodo) return;

        const posiciones = [
            [0.09, 0.02], [-0.09, -0.02], [0.02, 0.1], [-0.02, -0.1],
            [0.1, -0.07], [-0.1, 0.07], [0.0, 0.0], [0.06, -0.1], [-0.07, 0.1]
        ];
        quesoListo = posiciones.map(([x, z], i) => {
            const mechon = normalizarProp(nodo, 0.05 + (i % 3) * 0.01);
            mechon.position.set(x, 0, z);
            mechon.rotation.y = i * 0.7;
            return mechon;
        });
        intentarAgregarPepperoni();
    });
}

// ==========================================
// MODELOS REALES NUEVOS
// ==========================================
function cargarModelosReales(gltfLoader) {
    // ---- Horno ----
    gltfLoader.load('../../recursos/built-in_oven.glb', (gltf) => {
        const horno = ESTACIONES[1];
        const modelo = normalizarModelo(gltf.scene, 1.9, 'max');
        modelo.position.set(horno.pos[0], 0, horno.pos[2]);
        modelo.rotation.y = -Math.PI / 2;
        scene.add(modelo);
    }, undefined, (e) => console.error('[built-in_oven] error de carga', e));

    // ---- Campana ----
    gltfLoader.load('../../recursos/ge_stainless_steel_chimney_stylerange_hood.glb', (gltf) => {
        const campana = ESTACIONES[3];
        const modelo = normalizarModelo(gltf.scene, 1.3, 'max');
        modelo.position.set(campana.pos[0], 2.05, campana.pos[2]);
        scene.add(modelo);
    }, undefined, (e) => console.error('[hood] error de carga', e));

 // ---- REFRIGERADOR (Forzando la corrección de su offset interno) ----
gltfLoader.load('../../recursos/modern_refrigerator_with_freezer_drawer.glb', (gltf) => {
    const refri = gltf.scene;

    // 1. Calculamos la caja real del modelo para descubrir su offset oculto
    const caja = new Box3().setFromObject(refri);
    const centro = new Vector3();
    caja.getCenter(centro);

    // 2. Le restamos ese offset rebelde para centrar su geometría a la fuerza
    refri.position.set(-centro.x, -caja.min.y, -centro.z);

    // 3. Lo metemos en un Grupo limpio. Este grupo será el que moveremos.
    const wrapper = new Group();
    wrapper.add(refri);

    // 4. Ajustamos la escala (Ajusta este número si te sale muy gigante o diminuto)
    const alturaDeseada = 1.9;
    const escala = alturaDeseada / (caja.max.y - caja.min.y);
    wrapper.scale.setScalar(escala);

    // 5. AHORA SÍ, LO MANDAMOS A LA ESQUINA (Fondo a la derecha)
    wrapper.position.set(3.6, 0, -2.4);
    
    // 6. Lo rotamos para que vea hacia la isla y no a la pared
    wrapper.rotation.y = -Math.PI / 2; // Si queda mal, cámbialo por 0 o Math.PI

    scene.add(wrapper);
}, undefined, (e) => console.error('[refrigerador] error de carga', e));

    // ---- Fregadero ----
    gltfLoader.load('../../recursos/kitchen_counter_with_sink.glb', (gltf) => {
        const lavado = ESTACIONES[4];
        const modelo = normalizarModelo(gltf.scene, 0.95, 'y');
        modelo.position.set(lavado.pos[0], 0, lavado.pos[2]);
        modelo.rotation.y = -Math.PI / 2; 
        scene.add(modelo);
    }, undefined, (e) => console.error('[sink counter] error de carga', e));

    // ---- Bote de basura ----
    gltfLoader.load('../../recursos/trashcan.glb', (gltf) => {
        const lavado = ESTACIONES[4];
        const modelo = normalizarModelo(gltf.scene, 0.5, 'y');
        modelo.position.set(lavado.pos[0] + 0.85, 0, lavado.pos[2] + 0.3); 
        scene.add(modelo);
    }, undefined, (e) => console.error('[trashcan] error de carga', e));

    // ---- Charola ----
    gltfLoader.load('../../recursos/pizza__tray.glb', (gltf) => {
        const pase = ESTACIONES[5];
        const modelo = normalizarModelo(gltf.scene, 0.4, 'max');
        modelo.position.set(pase.pos[0] - 0.55, pase.top, pase.pos[2] - 0.15);
        scene.add(modelo);
    }, undefined, (e) => console.error('[charola] error de carga', e));

    // ---- Pizza real ----
    gltfLoader.load('../../recursos/pizza-optimized.glb', (gltf) => {
        const pase = ESTACIONES[5];
        const modelo = normalizarModelo(gltf.scene, 0.3, 'max');
        modelo.position.set(pase.pos[0] - 0.55, pase.top + 0.03, pase.pos[2] - 0.15);
        scene.add(modelo);
    }, undefined, (e) => console.error('[pizza] error de carga', e));

    // ---- Rodillo + cortador ----
    gltfLoader.load('../../recursos/pizza_box_rolling_pin_pizza_cutter.glb', (gltf) => {
        const armado = ESTACIONES[0];
        const modelo = normalizarModelo(gltf.scene, 0.42, 'max');
        modelo.position.set(armado.pos[0] - 0.7, armado.top, armado.pos[2] - 0.25);
        modelo.rotation.y = 0.4;
        scene.add(modelo);
    }, undefined, (e) => console.error('[rodillo/cortador] error de carga', e));

    // ---- Cajas de pizza ----
    gltfLoader.load('../../recursos/dominos_pizza_box.glb', (gltf) => {
        const recepcion = ESTACIONES[7];
        for (let i = 0; i < 3; i++) {
            const caja = normalizarModelo(gltf.scene, 0.36, 'max');
            caja.position.set(recepcion.pos[0], 0.12 + i * 0.045, recepcion.pos[2]);
            caja.rotation.y = i * 0.2;
            scene.add(caja);
        }
    }, undefined, (e) => console.error("[caja domino's 1] error de carga", e));

    gltfLoader.load('../../recursos/pizza_box_-dominos.glb', (gltf) => {
        const pase = ESTACIONES[5];
        const caja = normalizarModelo(gltf.scene, 0.36, 'max');
        caja.position.set(pase.pos[0] + 0.5, pase.top, pase.pos[2] + 0.1);
        caja.rotation.y = -0.3;
        scene.add(caja);
    }, undefined, (e) => console.error("[caja domino's 2] error de carga", e));
}

function cargarPiezasCocina(gltfLoader) {
    gltfLoader.load('../../recursos/cocina.glb', (gltf) => {
        const root = gltf.scene;
        root.updateMatrixWorld(true);

        const nodoVaso = root.getObjectByName('Cylinder1163_vidrio Vasos_0');
        if (nodoVaso) {
            const estanteria = ESTACIONES[6];
            const posiciones = [
                [-0.55, -0.9], [-0.2, -0.9], [0.15, -0.9], [0.5, -0.9],
                [-0.4, 0.1], [0.0, 0.1], [0.4, 0.1]
            ];
            posiciones.forEach(([dx, dz]) => {
                const vaso = normalizarProp(nodoVaso, 0.13);
                vaso.position.set(estanteria.pos[0] - 0.18, 1.575, estanteria.pos[2] + dz);
                scene.add(vaso);
            });
        }

        const nodoPlato = root.getObjectByName('Cylinder1086_ceramica_platos_bols_0');
        if (nodoPlato) {
            const armado = ESTACIONES[0];
            for (let i = 0; i < 3; i++) {
                const plato = normalizarProp(nodoPlato, 0.24);
                plato.position.set(armado.pos[0] + 0.55, armado.top + 0.02 + i * 0.025, armado.pos[2] - 0.28);
                scene.add(plato);
            }
        }
    });
}

function intentarAgregarPepperoni() {
    if (!grupoArmadoRef || !pepperoniListos || pepperoniColocados) return;
    pepperoniColocados = true;
    pepperoniListos.forEach(rodaja => {
        rodaja.position.x += -0.35;
        rodaja.position.z += 0.12;
        rodaja.position.y = 0.045;
        grupoArmadoRef.add(rodaja);
    });
    if (quesoListo) {
        quesoListo.forEach(mechon => {
            mechon.position.x += -0.35;
            mechon.position.z += 0.12;
            mechon.position.y = 0.04;
            grupoArmadoRef.add(mechon);
        });
    }
}

// ==========================================
// HITBOXES DE ESTACIONES
// ==========================================
function crearHitboxesEstaciones() {
    const matInvisible = new MeshBasicMaterial({ visible: false });
    ESTACIONES.forEach(st => {
        const [ax, ay, az] = st.radioHitbox;
        const caja = new Mesh(new BoxGeometry(ax, ay, az), matInvisible);
        caja.position.set(st.pos[0], st.top, st.pos[2]);
        caja.userData.station = st.id;
        scene.add(caja);
        hitboxes.push(caja);
    });
}

// ==========================================
// CÁMARA ORBITAL
// ==========================================
function onPointerDown(event) {
    arrastrando = true;
    camAnim = null;
    ultimoPointer = { x: event.clientX, y: event.clientY };
    pointerDownPos = { x: event.clientX, y: event.clientY };
}

function onPointerMove(event) {
    if (!arrastrando) {
        const hit = raycastEstacion(event);
        renderer.domElement.style.cursor = hit ? "pointer" : "grab";
        return;
    }

    const dx = event.clientX - ultimoPointer.x;
    const dy = event.clientY - ultimoPointer.y;
    ultimoPointer = { x: event.clientX, y: event.clientY };

    orbitTheta -= dx * 0.006;
    orbitPhi -= dy * 0.006;
    orbitPhi = clamp(orbitPhi, 0.25, 1.45);

    renderer.domElement.style.cursor = "grabbing";
}

function onPointerUp(event) {
    const movio = Math.hypot(event.clientX - pointerDownPos.x, event.clientY - pointerDownPos.y);
    arrastrando = false;
    renderer.domElement.style.cursor = "grab";

    if (movio < 6) {
        const hit = raycastEstacion(event);
        if (hit) seleccionarEstacion(hit);
    }
}

function onWheel(event) {
    event.preventDefault();
    orbitRadius += event.deltaY * 0.0035 * Math.max(orbitRadius * 0.5, 1);
    orbitRadius = clamp(orbitRadius, radioMin, radioMax);
}

function raycastEstacion(event) {
    if (!hitboxes.length) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    puntero2D.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    puntero2D.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(puntero2D, activeCamera);
    const intersecciones = raycaster.intersectObjects(hitboxes, false);
    return intersecciones.length ? intersecciones[0].object.userData.station : null;
}

function seleccionarEstacion(id) {
    const st = ESTACIONES.find(e => e.id === id);
    if (!st) return;

    const [ax, ay, az] = st.radioHitbox;
    const radioObjeto = new Vector3(ax, ay, az).length() * 0.5;
    const radio = clamp(radioObjeto * 1.5 + 0.5, 1.3, 3.4);
    const alturaCam = clamp(ay * 0.35 + 0.25, 0.4, 1.3);

    const objetivo = new Vector3(st.pos[0], st.top, st.pos[2]);
    const dir = new Vector3().subVectors(VISTA_GENERAL.target, objetivo);
    dir.y = 0;
    if (dir.lengthSq() < 0.0001) dir.set(0, 0, 1); else dir.normalize();

    const posDeseada = objetivo.clone().addScaledVector(dir, radio);
    posDeseada.y = st.top + alturaCam;

    animarCamaraA(posDeseada, objetivo.clone().setY(st.top + Math.min(alturaCam * 0.35, 0.3)));
}

function vistaGeneral() {
    animarCamaraA(VISTA_GENERAL.pos.clone(), VISTA_GENERAL.target.clone());
}

function animarCamaraA(posDestino, targetDestino) {
    camAnim = {
        t0: performance.now(),
        dur: 900,
        fromPos: activeCamera.position.clone(),
        toPos: posDestino,
        fromTarget: orbitTarget.clone(),
        toTarget: targetDestino
    };
}

function sincronizarCamaraDesdeVista(pos, target) {
    orbitTarget.copy(target);
    const rel = new Vector3().subVectors(pos, target);
    orbitRadius = rel.length() || 1;
    orbitPhi = Math.acos(clamp(rel.y / orbitRadius, -1, 1));
    orbitTheta = Math.atan2(rel.x, rel.z);
}

function animate() {
    if (camAnim) {
        const t = Math.min(1, (performance.now() - camAnim.t0) / camAnim.dur);
        const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

        activeCamera.position.lerpVectors(camAnim.fromPos, camAnim.toPos, e);
        orbitTarget.lerpVectors(camAnim.fromTarget, camAnim.toTarget, e);
        activeCamera.lookAt(orbitTarget);

        if (t >= 1) {
            camAnim = null;
            sincronizarCamaraDesdeVista(activeCamera.position, orbitTarget);
        }
    } else {
        activeCamera.position.set(
            orbitTarget.x + orbitRadius * Math.sin(orbitPhi) * Math.sin(orbitTheta),
            orbitTarget.y + orbitRadius * Math.cos(orbitPhi),
            orbitTarget.z + orbitRadius * Math.sin(orbitPhi) * Math.cos(orbitTheta)
        );
        activeCamera.lookAt(orbitTarget);
    }

    orthographicCamera.position.copy(activeCamera.position);
    orthographicCamera.lookAt(orbitTarget);

    renderer.render(scene, activeCamera);
}

function onWindowResize() {
    if (!container) return;

    width = container.clientWidth;
    height = container.clientHeight;

    perspectiveCamera.aspect = width / height;
    perspectiveCamera.updateProjectionMatrix();

    const frustumSize = 6;
    const aspect = width / height;
    orthographicCamera.left = -frustumSize * aspect / 2;
    orthographicCamera.right = frustumSize * aspect / 2;
    orthographicCamera.top = frustumSize / 2;
    orthographicCamera.bottom = -frustumSize / 2;
    orthographicCamera.updateProjectionMatrix();

    renderer.setSize(width, height);
}

init();
renderer.setAnimationLoop(animate);