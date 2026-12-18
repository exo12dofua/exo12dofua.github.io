// Opening sequence and main menu for the Exo6DOF viewer.
//   1. Start screen: browsers only let a page play sound after a click or key press.
//   2. Universidad del Atlántico institutional logo.
//   3. Main menu over the live 3D lab; each entry opens a short explanation and moves the camera to match.
// The menu is a plain panel in the same style as the viewer's toolbar (Segoe UI, the page's colour variables), so it
// follows the Dark backdrop too. Sounds are synthesised here (no audio files).

const TAU = Math.PI * 2;
const ORANGE = '#EB690B';
const NAME_FONT = 'Arial, "Helvetica Neue", Helvetica, sans-serif';
const UI_FONT = '"Segoe UI", -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif';

// ---------------------------------------------------------------------------------------------------------------------
// Near-full-screen Key Component & Dimension Slides (step-by-step presentation lightbox)
// ---------------------------------------------------------------------------------------------------------------------
const COMPONENT_DECK = [
  {
    id: 'actuator_x12',
    title: 'Actuador Pitch — RMD-X12-P20-320 (4×)',
    meta: 'Cadera y rodilla · 48 V · Planetario 20:1 · 85 / 320 N·m · 2,37 kg c/u',
    img: './drawings/actuator_x12.svg',
    partId: 'actuator_x12',
    desc: 'Alternativa de bajo costo y retro-impulsable frente a reductores armónicos: entrega 320 N·m pico para marcha, escaleras y sit-to-stand sin riesgo de bloqueo rígido por choque en miembro inferior.',
  },
  {
    id: 'actuator_x8',
    title: 'Actuador Hip Yaw — RMD-X8-P20-120 (2×)',
    meta: 'Rotación de cadera · 48 V · Planetario 20:1 · 43 / 120 N·m · ±30° · 1,40 kg c/u',
    img: './drawings/actuator_x8.svg',
    partId: 'actuator_x8',
    desc: 'Añade solo 2 GDL activos de rotación en pelvis para permitir giros encadenados en espacios reducidos (< 0,85 m), evitando la complejidad y el costo de caderas esféricas de 3 ejes.',
  },
  {
    id: 'hip_yaw_tower',
    title: 'Torre Hip Yaw y Mesa Giratoria',
    meta: 'Aluminio 7075-T6 CNC 3 ejes · 2,60 kg · Rodamiento candidato THK RB10016 (SF 6,16)',
    img: './drawings/hip_yaw_tower.svg',
    partId: 'hip_yaw_tower',
    desc: 'Aloja verticalmente el actuador X8-120 y transfiere la carga axial y flectora de la pierna al chasis pélvico mediante rodamiento de rodillos cruzados sin soldadura.',
  },
  {
    id: 'hip_yaw_fork',
    title: 'Horquilla Hip Yaw',
    meta: 'Aluminio 7075-T6 CNC · 1,02 kg · 176 × 118 × 158 mm',
    img: './drawings/hip_yaw_fork.svg',
    partId: 'hip_yaw_fork',
    desc: 'Conecta la mesa giratoria de guiñada con el actuador X12 de cadera y soporta el anclaje móvil del haz de cables con recorrido ±30°.',
  },
  {
    id: 'hip_cassette',
    title: 'Casete Rodante de Cadera (Gestión de Cableado)',
    meta: 'PETG impreso 3D · 0,115 kg · Recorrido −25° a +110°',
    img: './drawings/hip_cassette.svg',
    partId: 'hip_cassette',
    desc: 'Guía el cable de fábrica del motor de rodilla intacto (sin cortar ni dividir conductores) mediante un bucle en U de longitud constante con carriles separados de 4 mm.',
  },
  {
    id: 'pelvic_crossbar',
    title: 'Barra Pélvica Transversal',
    meta: 'Aluminio 7075-T6 CNC · 1,94 kg · 34 × 556 × 84 mm',
    img: './drawings/pelvic_crossbar.svg',
    partId: 'pelvic_crossbar',
    desc: 'Une rígidamente ambas torres de cadera con la columna dorsal y mantiene el ancho total fijo en 637,5 mm (< puerta estándar de 750 mm).',
  },
  {
    id: 'dorsal_spine',
    title: 'Columna Dorsal Estructural',
    meta: 'Aluminio 7075-T6 placa 12 mm · 2,53 kg · 8× Ø6,4 mm restaurados · Z máx 1422 mm',
    img: './drawings/dorsal_spine.svg',
    partId: 'dorsal_spine',
    desc: 'Espina dorsal del exoesqueleto: soporta la mochila de potencia (12,06 kg) con espárragos PEM FH-M6 al ras y se ancla al arnés ergonómico del usuario.',
  },
  {
    id: 'thigh_outer',
    title: 'Eslabones de Muslo — Doble Pletina (Externo e Interno)',
    meta: 'Aluminio 7075-T6 · 430 mm entre ejes · Externo 1,15 kg / Interno 1,44 kg',
    img: './drawings/thigh_outer.svg',
    partId: 'thigh_outer',
    desc: 'Doble soporte CNC entre cadera y rodilla con abrazadera anterior de EVA y rodamientos concéntricos ISO 6828-2RS que descargan los momentos flectores fuera del motor.',
  },
  {
    id: 'shank_3d',
    title: 'Eslabón Tibial (Pierna 3D)',
    meta: 'Aluminio 7075-T6 · 430 mm rodilla–tobillo · 2,31 kg',
    img: './drawings/shank_3d.svg',
    partId: 'shank_3d',
    desc: 'Transmite el torque de rodilla hasta el tobillo pasivo e integra la horquilla superior para el amortiguador de resorte trasero a 105 mm del eje.',
  },
  {
    id: 'shoe_and_yoke',
    title: 'Zapato, Yugo y Tobillo Pasivo con Resorte',
    meta: 'Aluminio 7075-T6 · 1,69 kg · −15° PF / +15° DF · Resorte 165 mm (precarga +2°)',
    img: './drawings/shoe_and_yoke.svg',
    partId: 'shoe_and_yoke',
    desc: 'Decisión clave de bajo costo y baja inercia distal: elimina 2 motores pesados en el pie usando suela mecedora y resorte helicoidal trasero para evitar pie caído.',
  },
  {
    id: 'dorsal_module',
    title: 'Módulo Dorsal Rev J — Placa Base y Mamparos Fijos',
    meta: '6061-T6 (3 mm) + 5052-H32 fijos + Tapa PETG sin cables · 398 × 479 × 65 mm · 12,06 kg',
    img: './drawings/dorsal_baseplate.svg',
    partId: 'dorsal_baseplate',
    desc: 'Distribución monocapa de 65 mm: todos los conectores (GX16 Hold, GX20 carga, llave, paro BH-T y prensaestopas M25) van en mamparos fijos para retirar la tapa PETG sin desconectar cables.',
  },
  {
    id: 'electrical_revj',
    title: 'Diagrama Eléctrico, Protecciones y Buses CAN (Rev J)',
    meta: '48 V 13S4P · Fusible BF1 58 V · Mean Well RSD-60L-12 aguas arriba · 3× CAN aislados',
    img: './drawings/diagrama_electrico_revj.svg?v=2',
    partId: 'electrical_revj',
    desc: 'Política cerrada de seguridad: GX16 Hold mantiene 48 V ON con bloqueo activo; BH-T corta la bobina del contactor ante falla eléctrica; protección térmica en 2 niveles (KSD301 85 °C → GPIO para Hold suave + corte manual-reset 125 °C en la bobina ante MOSFET en corto); la Jetson recibe 12 V aguas arriba para nunca perder telemetría.',
  },
];

const STRUCTURE_DECK = [
  {
    id: 'dims_general',
    title: 'Diagrama de Dimensiones Generales — Exo6DOF Rev J (CAD Real)',
    meta: 'Altura 1 512 mm (suelo a columna) · Ancho 633–637,5 mm · Muslo 430 · Pierna 430 · Masa 66,11 kg',
    img: './drawings/dimensiones_generales_revj.svg?v=3',
    desc: 'Proyección ortogonal HLR real desde los sólidos BRep de FreeCAD Rev J: alturas desde suelo (tobillo 90, rodilla 520, cadera 950, tope columna 1 512 mm), separación de yaw (474 mm) y perfil dorsal de 65 mm.',
  },
  {
    id: 'tower_fem_bc',
    title: 'FEM Torre Hip Yaw (CalculiX B7) — Cargas, Reacciones y Esfuerzo',
    meta: '7075-T651 · FIX X=−136 (1385 nodos) · LOAD anillo Z=1004 (1008 nodos) · 151,0 MPa marcha / 159 MPa fatiga',
    img: './drawings/tower_fem_bc_and_stress.png?v=1',
    desc: 'Condiciones de frontera exactas del FEM en CalculiX: carga vertical +1400 N (brazo 114 mm → Mroll) + 200 N·m pitch en el asiento del rodamiento Z=1004, empotramiento y reacciones en la cara de la barra pélvica X=−136, y concentración en el escalón superior.',
  },
  {
    id: 'tower_fem_cmp',
    title: 'Comparativa FEM 3D — Baseline vs. 3 Variantes de Placas Planas',
    meta: 'Baseline 151 MPa · Opción 1: 51,5 MPa · Opción 2: 81,6 MPa · Opción 3: 81,5 MPa (escala 0–185 MPa)',
    img: './drawings/tower_variants_comparison.png?v=1',
    desc: 'Estudio comparativo directo en CalculiX C3D10 bajo marcha nominal (1400 N + 200 N·m): eliminar el tocho de 80 mm y apoyar en el tope de la barra (Z=902) reduce el esfuerzo 3× hasta 51,5 MPa.',
  },
  COMPONENT_DECK[6], // dorsal_spine
  COMPONENT_DECK[5], // pelvic_crossbar
  COMPONENT_DECK[2], // hip_yaw_tower
  COMPONENT_DECK[7], // thigh_outer
  COMPONENT_DECK[8], // shank_3d
  COMPONENT_DECK[9], // shoe_and_yoke
];

const MUJOCO_DECK = [
  {
    id: 'mj_hold_vs_kill',
    title: 'MuJoCo 4.2 · Escenario 2: Frenado Dinámico Hold (GX16) vs. Corte 48 V (BH-T)',
    meta: 'Barrido real en descenso: 6 ms → 36,2 mm (269 N·m) · 50 ms → 45,5 mm (320 N·m) · Corte 48 V → tope 312 ms / suelo 728 ms',
    img: './mujoco_clips/02_hold_vs_kill.webp?v=2',
    desc: 'Prueba dinámica real desde sentadilla en movimiento con latencia aplicada (6/10/20/50 ms): el bloqueo activo en los drivers detiene las articulaciones en 36,2 mm a 6 ms (frente al colapso de rodilla en 312 ms sin 48 V). Nota honesta: incluso con articulaciones bloqueadas, el tobillo pasivo exige muletas si el CG sale del polígono.',
  },
  {
    id: 'mj_push_recovery',
    title: 'MuJoCo 4.2 · Escenario 1: Estabilidad y Recuperación ante Empuje (LQR 6-DOF)',
    meta: 'LQR base 9,85 kN/m: inestable sin muletas · Demo con resorte bidireccional 35 kN/m: +20/−15 N (99,4 N·m, 413 W)',
    img: './mujoco_clips/01_push_recovery.webp?v=2',
    desc: 'Hallazgo cruzado con Claude Opus 5.5: en base libre con resorte pasivo 9,85 kN/m las muletas son obligatorias para estar de pie. La mejora a 35 kN/m en MuJoCo depende de un tendón bidireccional (tracción en DF) y eleva el par en PF a 128,6 N·m — requiere validación en hardware cautivo antes de cambiar el resorte.',
  },
  {
    id: 'mj_sit_to_stand',
    title: 'MuJoCo 4.2 · Escenario 3: Sit-to-Stand → Transición a Equilibrio LQR',
    meta: '85°→6° rodilla · 104° cadera (≤ 108°) · Apoyo saturado en despegue (340 N pull + 180 N up + 160 N·m) → 0 N a t = 2,55 s',
    img: './mujoco_clips/03_sit_to_stand.webp?v=2',
    desc: 'Levantamiento completo en base libre: el despegue desde silla satura la asistencia frontal (requiere barra/andador frontal o pies más recogidos con resorte solo-compresión, no solo reposabrazos pasivos). Tras t = 2,55 s logra equilibrio erguido sin manos a Z = 0,945 m.',
  },
  {
    id: 'mj_bathroom_yaw',
    title: 'MuJoCo 4.2 · Escenario 4: Giro en Baño mediante Hip Yaw (RMD-X8)',
    meta: '5 pasos × 24° cmd → 77,5° netos (65 % eficiencia por deslizamiento) · Ø 0,67 m · 111,0 N·m X8 (< 120 N·m) · 0 N·m en yaw',
    img: './mujoco_clips/04_bathroom_yaw.webp?v=2',
    desc: 'Giro en sitio usando 100 % el par de los actuadores RMD-X8-P20-120 y fricción de suela (μ = 0,90). Con 5 pasos alcanza 77,5° (se requieren 6 pasos para 90° netos) y apoyo lateral de muletas para centrar la pelvis.',
  },
  {
    id: 'mj_level_walk',
    title: 'MuJoCo 4.2 · Escenario 5: Marcha en Base Libre + Regen Escaleras (Analítico)',
    meta: '+0,89 m avance (0 N empuje frontal / 0 N·m yaw) · Regen bajada 282,6 W vs. 4,7 Ω (705,9 W @ 57,6 V)',
    img: './mujoco_clips/05_level_walk.webp?v=2',
    desc: 'Marcha en lazo cerrado con propulsión generada por los 6 motores y contacto de suela mecedora (advertencia: picos PD de impacto al talón no aptos para dimensionamiento eléctrico — usar dinámica inversa validada 215 W / 15 A). Verificación analítica de regen en descenso: 282,6 W < 705,9 W (2,5× margen).',
  },
];

// ---------------------------------------------------------------------------------------------------------------------
// Menu content — Complete Exo6DOF Rev J engineering design walkthrough (from verified RevJ CAD, FEM, and MuJoCo data).
// ---------------------------------------------------------------------------------------------------------------------
const SECTIONS = [
  {
    id: 'req', label: '1. Requisitos y misión', cam: 'hero', motion: 'Walk',
    body: [
      'La misión principal de Exo6DOF Rev J es desarrollar un exoesqueleto de miembro inferior de bajos grados de libertad (6-DOF) y bajo costo que permita a personas con movilidad reducida ejecutar actividades de la vida diaria (AVD / ADLs) en entornos reales.',
      'El sistema resuelve cuatro tareas funcionales esenciales: (1) marcha normal en terreno plano, (2) sentarse y ponerse de pie desde una silla estándar (sit-to-stand), (3) subir escaleras, y (4) girar en espacios reducidos como un baño o pasillo (< 0,85 m) mediante dos grados de libertad activos de rotación de cadera (hip yaw) — dos GDL adicionales respecto a exoesqueletos comerciales de 4 GDL como ReWalk o Indego.',
      'Salvedad operativa esencial (uso asistido con muletas): al operar con 6 actuadores (sin abducción lateral en cadera ni motores en el tobillo), el equilibrio lateral en apoyo monopodal y el equilibrio sagital en reposo/despegue se asisten obligatoriamente con muletas de antebrazo (o barras/andador), siguiendo el mismo estándar clínico de ReWalk, Ekso e Indego; sobre esa base, el Exo6DOF añade 2 GDL de rotación de cadera (Hip Yaw) para giros cerrados en interiores. Esta decisión mantiene el ancho en 637,5 mm (< puerta de 750 mm), reduce peso distal, evita una 3.ª tarjeta de potencia y mantiene viable la fabricación CNC en 3 ejes.',
    ],
    facts: [
      ['Misión central', 'Exoesqueleto 6-DOF de bajo costo para AVD'],
      ['Modo de operación', 'Asistido con muletas de antebrazo (estándar 4–6 GDL)'],
      ['Ventaja frente a 4 GDL', '+2 GDL activos de Hip Yaw (giro en Ø 0,67 m)'],
      ['AVD cubiertas', 'Marcha · Sentarse/pararse · Escaleras · Giro en baño'],
      ['Grados de libertad', '6 activos (4 pitch + 2 yaw) + 2 tobillos pasivos'],
      ['Usuario objetivo', '1,60–1,90 m, hasta 90 kg'],
      ['Paso por puerta / giro', 'Ancho 637,5 mm (< 750) · Giro < 0,85 m'],
    ],
    actions: [
      { label: 'Ver marcha normal', motion: 'Walk', cam: 'side' },
      { label: 'Ver sentarse / pararse', motion: 'SitToStand', cam: 'side' },
      { label: 'Ver subir escaleras', motion: 'Stairs', cam: 'hero' },
      { label: 'Ver giro en sitio (baño)', motion: 'HipYawTurn', cam: 'hero' },
    ],
  },
  {
    id: 'mech', label: '2. Trade-off y componentes clave', cam: 'side', motion: 'Walk',
    body: [
      'El análisis de compromisos (trade-off) priorizó costo accesible, mantenibilidad en taller y seguridad en miembro inferior: cuatro actuadores planetarios MyActuator RMD-X12-P20-320 (85/320 N·m) para cadera/rodilla en lugar de armónicos costosos y vulnerables a impactos, más dos RMD-X8-P20-120 (43/120 N·m, ±30°) para hip yaw.',
      'Cada decisión de arquitectura elimina complejidad innecesaria: tobillos pasivos sin motor distal (previsto en Rev K con tope amortiguado en −2° PF + resistencia progresiva en DF hasta +15° para uso seguro con muletas), chasis en aluminio 7075-T6 fresable en CNC 3 ejes (sin soldadura) y casete rodante en PETG para guiar cables de fábrica intactos sin cortar ni empalmar.',
      'Explora a continuación los 12 planos clave uno por uno en vista de pantalla completa con sus planos CAD reales y justificación de diseño.',
    ],
    facts: [
      ['Pitch cadera / rodilla', '4 × RMD-X12-P20-320 (planetario 20:1)'],
      ['Rotación (hip yaw)', '2 × RMD-X8-P20-120 (43 / 120 N·m, ±30°)'],
      ['Equilibrio asistido', 'Muletas de antebrazo (sin motores en pie/abducción)'],
      ['Tobillo pasivo', 'Sin motor · resorte 165 mm + tope amortiguado (−2°/+15°)'],
      ['Gestión de cables', 'Casete rodante PETG (arnés intacto)'],
    ],
    actions: [
      { label: '▶ Recorrer 12 planos clave (pantalla completa · B/N)', openDeck: 'components', startIdx: 0, primary: true },
      { label: 'Activar modo línea CAD 3D', toggleCadLine: true },
    ],
    deckPreview: 'components',
  },
  {
    id: 'struct', label: '3. Estructura principal, dimensiones y FEM', cam: 'rear',
    body: [
      'La estructura principal tiene una altura de 1 512 mm desde el suelo al tope de columna (1 550 mm con guarda BH-T), ancho fijo de 633–637,5 mm (apto para puertas de 750 mm) y eslabones de 430 mm en muslo y 430 mm en pierna. La masa medida en CAD Rev J es de 66,11 kg (12,06 kg módulo dorsal + 53,26 kg chasis y motores), con 5,5 % de margen bajo los 70 kg de referencia.',
      'A 66–70 kg las maniobras de uso diario (marcha, escaleras, sentarse-pararse y giro en apoyo) operan dentro de los límites eléctricos y térmicos incluso a 39–41,6 V. El paso reactivo de tropiezo en 420 ms supera 320 N·m y queda descartado formalmente para este prototipo.',
      'El FEM en CalculiX sobre la torre 7075-T651 da 151,4 MPa en marcha nominal y 176,4 MPa bajo sensibilidad 160 kg × 1,2 g frente a 159 MPa de fatiga — marcado como revisión estructural obligatoria antes de manufactura.',
    ],
    diagramCard: {
      img: './drawings/dimensiones_generales_revj.svg?v=3',
      caption: 'Plano de dimensiones generales Rev J (B/N · clic para pantalla completa)',
      openDeck: 'structure',
      startIdx: 0,
    },
    facts: [
      ['Dimensiones generales', '1 512 alto × 633–637,5 ancho × 432 mm prof.'],
      ['Eslabones y ejes', 'Muslo 430 · Pierna 430 · Tobillo +90 mm'],
      ['Masa total Rev J (CAD)', '66,11 kg (módulo dorsal 12,06 kg)'],
      ['Torre FEM (1,4 kN / 1,2 g)', '151,4 MPa / 176,4 MPa (Sy 503 MPa)'],
      ['Columna y placa base', '7075-T6 12 mm (Ø6,4) + 8× PEM FH-M6'],
    ],
    actions: [
      { label: '▶ Diagrama de dimensiones y estructura (pantalla completa)', openDeck: 'structure', startIdx: 0, primary: true },
      { label: 'Visor FEM 3D: Torre y Variantes', openUrl: './fem_viewer.html' },
      { label: 'Visor FEM 3D: Todas las Piezas (Preliminar)', openUrl: './fem_all_parts.html' },
      { label: 'Ver plano columna dorsal 3D', openParts: 'dorsal_spine' },
      { label: 'Ver plano torre yaw 3D', openParts: 'hip_yaw_tower' },
    ],
  },
  {
    id: 'elec', label: '4. Electrónica, CAN y seguridad', cam: 'rear',
    body: [
      'El módulo dorsal Rev J distribuye todo en una sola capa de ~65 mm sobre una placa plana 6061-T6 de 3 mm con tres mamparos fijos de 5052 (BH-B-L, BH-B-R, BH-T). Todos los conectores, prensaestopas M25, llave general y corte van en los mamparos: la tapa PETG se retira sin desconectar un solo cable.',
      'Arquitectura CAN de 3 buses aislados (L pierna izq., R pierna der., S: Adaptador S → PB-L → PB-R → BMS) con referencia única de tierra en el borne −48 V. El convertidor Mean Well RSD-60L-12 (60 W, montaje a chasis) se alimenta aguas arriba del contactor para que la Jetson Orin Nano nunca pierda telemetría.',
      'Política cerrada de paro sin freno mecánico: el botón de paro alcanzable por el usuario (en cinturón ilíaco frontal o clip de muleta, sobre conector GX16 aislado sin 48 V) mantiene la potencia encendida y ordena bloqueo activo en posición (< 10 ms); el botón superior protegido (BH-T) corta la bobina del contactor solo ante falla eléctrica; el firmware impone reserva de carga para no llegar jamás al corte del BMS.',
    ],
    facts: [
      ['Batería / Potencia', '13S4P 48 V · 2× RobStride Power Board'],
      ['DC/DC lógica', 'Mean Well RSD-60L-12 (60 W, aguas arriba)'],
      ['Frenado regenerativo', 'Resistencias en banda superior + KSD301 85 °C (GPIO) + 125 °C'],
      ['Buses CAN', '3× USB-CAN aislados (L, R @ 1 Mbps; S @ BMS)'],
      ['Paro alcanzable vs. falla', 'Hold en cinturón/muleta (sin 48 V) · BH-T = corte contactor'],
    ],
    actions: [
      { label: 'Ver diagrama eléctrico y CAN (Rev J)', openParts: 'electrical_revj' },
      { label: 'Ver interior 3D (quitar tapa PETG)', toggleCover: true, cam: 'dorsal' },
      { label: 'Ver plano placa base y mamparos', openParts: 'dorsal_baseplate' },
    ],
  },
  {
    id: 'cad', label: '5. Planos CAD 2D y piezas 3D', cam: 'hero',
    body: [
      'Cada pieza principal se exporta directamente desde los sólidos BRep paramétricos de FreeCAD 26.3: planos vectoriales SVG en proyección ortogonal de tercer ángulo + isométrico con líneas ocultas reales (TechDraw HLR) y mallas STL 3D con modo de dibujo técnico en líneas.',
      'Puedes alternar tanto el conjunto animado completo como cada pieza individual a modo Línea CAD (ocultación de caras en blanco + aristas vivas) para verificar que la geometría es CAD real fabricable y no arte generativo.',
    ],
    facts: [
      ['Piezas catalogadas', '14 subconjuntos clave de Rev J'],
      ['Planos 2D', 'SVG A3 vectoriales reales (FreeCAD HLR)'],
      ['Exportaciones FAB', 'STEP 1067 sólidos + 4 DXF de contorno único'],
    ],
    actions: [
      { label: 'Abrir explorador de 14 piezas CAD', openParts: 'dorsal_spine' },
      { label: 'Alternar modo Línea CAD en 3D', toggleCadLine: true },
    ],
  },
  {
    id: 'val', label: '6. Validación y MuJoCo', cam: 'hero',
    body: [
      'Rev J pasó por auditoría cruzada independiente entre tres modelos (Claude, Codex y Gemini). Se cerraron 518 piezas, 0 choques rígidos en el módulo, 0 extremos sueltos y barridos de cadera −25°..+110°, más verificación eléctrica profunda (HS100 4,7 Ω, KSD301 a GPIO y botón Hold 2NC alcanzable en cintura).',
      'El controlador de 6-DOF en lazo cerrado en MuJoCo 4.2 (base libre real de 156,1 kg sin sujeción artificial) evalúa 5 escenarios con animaciones físicas observables: Empuje LQR, Botón Hold vs. Corte de Potencia lado a lado, Sit-to-Stand, Giro de Baño en 0,67 m y Marcha + Regen. Las simulaciones confirman la eficacia del freno activo (< 10 ms) y la necesidad física de muletas de antebrazo (y arnés aéreo en pruebas iniciales) debido a los tobillos pasivos y la ausencia de abducción motorizada.',
    ],
    diagramCard: {
      img: './mujoco_clips/02_hold_vs_kill.webp?v=1',
      caption: 'Animación física MuJoCo 4.2: GX16 Active Hold vs. BH-T Fault Kill (clic para ver los 5 escenarios)',
      openDeck: 'mujoco',
      startIdx: 0,
    },
    actions: [
      { label: '▶ Ver 5 animaciones físicas MuJoCo 4.2 (pantalla completa)', openDeck: 'mujoco', startIdx: 0, primary: true },
      { label: 'Visor FEM 3D: Torre', openUrl: './fem_viewer.html' },
      { label: 'Visor FEM 3D: Todas las Piezas', openUrl: './fem_all_parts.html' },
    ],
    facts: 'validation',
  },
  {
    id: 'controls', label: '7. Controles y créditos', cam: 'hero', credits: true,
    keys: [
      ['Arrastrar', 'girar la cámara'],
      ['Rueda / pellizcar', 'acercar o alejar'],
      ['Clic derecho', 'desplazar vista'],
      ['Espacio', 'pausa / reproducir'],
      ['1 – 4', 'cambiar movimiento (Walk / Turn / Stairs / STS)'],
      ['L', 'alternar modo Línea CAD'],
      ['C', 'ocultar / transparentar tapa dorsal'],
      ['P', 'abrir explorador de planos CAD 2D/3D'],
      ['M / H / Esc', 'sonido / interfaz / menú'],
    ],
    body: ['Usa la barra inferior para alternar entre los 4 movimientos, cambiar entre render realista y Línea CAD técnica, abrir la tapa del módulo dorsal o inspeccionar los 14 planos CAD individuales.'],
  },
];

const CREDITS_HTML = `
  <p class="mx-p"><b>Universidad del Atlántico</b> · Facultad de Ingeniería<br>Programa de Ingeniería Mecánica · Exo6DOF Rev J (2026)</p>
  <p class="mx-p mx-sub">Herramientas y recursos</p>
  <ul class="mx-cred">
    <li>FreeCAD 26.3 (CAD paramétrico, TechDraw HLR, STEP/DXF).</li>
    <li>MuJoCo 4.2 &amp; CalculiX (verificación dinámica y FEM).</li>
    <li>Blender 5.3 + MPFB2 (rig 6-DOF y animación multi-clip).</li>
    <li>three.js r170, motor 3D, licencia MIT.</li>
    <li>Poly Haven: HDRI dancing_hall, round_platform y cyclorama_hard_light, licencia CC0.</li>
    <li>Foto del tablero: Kamil Czaiński, Wikimedia Commons, <a href="https://creativecommons.org/licenses/by-sa/4.0" target="_blank" rel="noopener">CC BY-SA 4.0</a>.</li>
    <li>Sonidos sintetizados en el navegador.</li>
  </ul>`;

// ---------------------------------------------------------------------------------------------------------------------
const CSS = `
#ix, #ix * { box-sizing: border-box; }
#ix { position: fixed; inset: 0; z-index: 60; overflow: hidden; color: #fff; font-family: ${UI_FONT}; background: #0b1633; }
#ix.gone { display: none; }
#ix .ix-layer { position: absolute; inset: 0; }
#ix-bg { background: radial-gradient(ellipse at 50% 46%, #12224a 0%, #0b1633 70%); }
#ix-gate { display: grid; place-items: center; cursor: pointer; z-index: 5; transition: opacity .5s; outline: none; text-align: center; }
#ix-gate .k { font: 400 16px/1.4 ${UI_FONT}; color: #e3e8f3; }
#ix-gate .s { margin-top: 4px; font: 400 13px/1.4 ${UI_FONT}; color: #7d8bad; }
#ix-load { position: absolute; left: 50%; bottom: 10vh; width: min(240px, 60vw); transform: translateX(-50%); }
#ix-load .bar { height: 2px; background: rgba(255,255,255,.14); overflow: hidden; }
#ix-load .bar i { display: block; height: 100%; width: 0; background: #e3e8f3; transition: width .2s; }
#ix-load .t { margin-top: 8px; font: 400 12px/1 ${UI_FONT}; color: #7d8bad; text-align: center; }

#ix-dev { opacity: 0; }
#ix-dev svg { position: absolute; left: 50%; top: 50%; width: min(120vh, 165vw); height: auto; transform: translate(-50%, -50%); overflow: visible; }
#ix-dev .g-big { fill: none; stroke: #8fa6d1; stroke-width: 1.3; stroke-linejoin: round; vector-effect: non-scaling-stroke; opacity: .45; }
#ix-dev .g-small { fill: none; stroke: ${ORANGE}; stroke-width: 1.5; stroke-linejoin: round; vector-effect: non-scaling-stroke; opacity: .85; }
#ix-dev .g-cl { stroke: #8fa6d1; stroke-width: 1; vector-effect: non-scaling-stroke; stroke-dasharray: 28 6 4 6; opacity: 0; }
#ix-dev .ix-name { position: absolute; left: 0; right: 0; top: 50%; transform: translateY(-50%); text-align: center; }
#ix-dev .ix-halo { position: absolute; left: 50%; top: 50%; width: min(86vw, 900px); height: 30vh; transform: translate(-50%, -50%); background: radial-gradient(closest-side, rgba(11,22,51,.9), rgba(11,22,51,.55) 60%, transparent); pointer-events: none; }
#ix-dev .ix-by { position: relative; font: 400 clamp(14px, 1.3vw, 17px)/1.3 ${NAME_FONT}; color: #aab7d4; opacity: 0; }
#ix-dev .ix-w1 { position: relative; margin-top: 8px; font: 400 clamp(30px, 4.4vw, 60px)/1.1 ${NAME_FONT}; color: #fff; white-space: nowrap; opacity: 0; }

#ix-ua { opacity: 0; background: #fff; display: grid; place-items: center; }
#ix-ua img { height: min(38vh, 280px); width: auto; opacity: 0; }
#ix-ua .wait { position: absolute; left: 0; right: 0; bottom: 9vh; text-align: center; font: 400 13px/1 ${UI_FONT}; color: #7a8599; opacity: 0; transition: opacity .4s; }
#ix-skip { position: absolute; right: 24px; bottom: 22px; z-index: 6; font: 400 13px/1 ${UI_FONT}; color: #7d8bad; opacity: 0; transition: opacity .5s; cursor: pointer; padding: 8px; }
#ix-skip.on { opacity: 1; }
#ix.light #ix-skip { color: #8a93a6; }

/* ---- main menu: same surface, ink and hairlines as the toolbar ---- */
body.in-menu #brand, body.in-menu #telemetry, body.in-menu #toolbar, body.in-menu #hud-toggle { opacity: 0 !important; pointer-events: none !important; }
#mx { position: fixed; inset: 0; z-index: 30; pointer-events: none; font-family: ${UI_FONT}; color: var(--ink, #0f172a); }
#mx.off { display: none; }
#mx .mx-col { position: absolute; left: 0; top: 0; bottom: 0; width: clamp(320px, 28vw, 380px); pointer-events: auto; display: flex; flex-direction: column;
  padding: 24px 24px 16px; background: var(--bg-surface, rgba(250,251,253,.92)); border-right: 1px solid var(--border, rgba(15,23,42,.14));
  -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); transform: translateX(-10px); opacity: 0; transition: transform .4s ease, opacity .4s ease; }
#mx.on .mx-col { transform: none; opacity: 1; }
#mx .mx-brand { display: flex; align-items: center; gap: 12px; }
#mx .mx-brand img { height: 46px; width: auto; display: block; background: #fff; padding: 3px 4px; border: 1px solid var(--border, rgba(15,23,42,.14)); }
#mx .mx-brand .t { font-size: 20px; font-weight: 600; line-height: 1.2; }
#mx .mx-brand .u { font-size: 12.5px; color: var(--ink-muted, #526075); }
#mx .mx-desc { margin-top: 16px; font-size: 13.5px; line-height: 1.5; color: var(--ink-muted, #526075); }
#mx .mx-start { margin-top: 16px; width: 100%; height: 40px; border: 0; cursor: pointer; background: var(--active-bg, #0f172a); color: var(--active-ink, #fff); font: 600 14px ${UI_FONT}; }
#mx .mx-start:hover, #mx .mx-start:focus-visible { opacity: .88; outline: none; }
#mx .mx-body { position: relative; flex: 1; min-height: 0; margin-top: 18px; overflow-y: auto; overflow-x: hidden; scrollbar-width: thin; }
#mx .mx-list.hide, #mx .mx-sec.hide { display: none; }
#mx .mx-item { appearance: none; width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 11px 6px; border: 0; border-top: 1px solid var(--border, rgba(15,23,42,.14));
  background: none; color: var(--ink, #0f172a); font: 400 14px ${UI_FONT}; text-align: left; cursor: pointer; }
#mx .mx-item:last-child { border-bottom: 1px solid var(--border, rgba(15,23,42,.14)); }
#mx .mx-item::after { content: "›"; color: var(--ink-muted, #526075); font-size: 18px; line-height: 1; }
#mx .mx-item:hover, #mx .mx-item:focus-visible { background: var(--hover-bg, rgba(15,23,42,.06)); outline: none; }
#mx .mx-back { appearance: none; background: none; border: 0; padding: 2px 0; color: var(--ink-muted, #526075); font: 400 13px ${UI_FONT}; cursor: pointer; }
#mx .mx-back:hover, #mx .mx-back:focus-visible { color: var(--ink, #0f172a); outline: none; text-decoration: underline; }
#mx .mx-h2 { margin-top: 10px; font-size: 18px; font-weight: 600; line-height: 1.3; }
#mx .mx-p { margin-top: 10px; font-size: 13.5px; line-height: 1.55; }
#mx .mx-sub { margin-top: 18px; font-weight: 600; }
#mx .mx-tab { margin-top: 14px; width: 100%; border-collapse: collapse; font-size: 13px; }
#mx .mx-tab td { padding: 7px 0; border-top: 1px solid var(--border, rgba(15,23,42,.14)); vertical-align: top; }
#mx .mx-tab tr:last-child td { border-bottom: 1px solid var(--border, rgba(15,23,42,.14)); }
#mx .mx-tab td:first-child { color: var(--ink-muted, #526075); padding-right: 12px; }
#mx .mx-tab td:last-child { text-align: right; font-variant-numeric: tabular-nums; }
#mx kbd { font: 400 12px ${UI_FONT}; border: 1px solid var(--border-strong, rgba(15,23,42,.24)); border-radius: 3px; padding: 1px 6px; white-space: nowrap; }
#mx .mx-cred { margin: 6px 0 0 18px; font-size: 13px; line-height: 1.55; }
#mx .mx-cred li { margin-top: 4px; }
#mx a { color: #00378B; }
body.theme-dark #mx a { color: #7cb3ff; }
#mx .mx-foot { margin-top: 12px; font-size: 12px; color: var(--ink-muted, #526075); }
#mx .mx-foot b { color: var(--ink, #0f172a); font-weight: 600; }
#mx .mx-act-pri { width: 100%; border: 1px solid #00378B !important; background: #00378B !important; color: #fff !important; font-weight: 600 !important; padding: 9px 11px !important; text-align: center; }
#mx .mx-act-pri:hover { opacity: .9; }
#mx .mx-dcard { margin: 12px 0 8px; border: 1px solid var(--border-strong, rgba(15,23,42,.24)); background: #fff; cursor: pointer; overflow: hidden; }
#mx .mx-dcard img { display: block; width: 100%; height: auto; }
#mx .mx-dcard .cap { padding: 7px 9px; font-size: 11.5px; color: #00378B; font-weight: 600; border-top: 1px solid rgba(15,23,42,.12); background: #f8fafc; }
#mx .mx-dcard:hover .cap { background: #eef4ff; }
#mx .mx-chips { display: flex; flex-wrap: wrap; gap: 5px; margin: 8px 0 6px; }
#mx .mx-chip { appearance: none; border: 1px solid var(--border, rgba(15,23,42,.16)); background: none; color: var(--ink, #0f172a); font: 500 11px/1.2 ${UI_FONT}; padding: 5px 7px; cursor: pointer; text-align: left; }
#mx .mx-chip:hover { background: var(--hover-bg, rgba(15,23,42,.06)); border-color: #00378B; }
#mx .mx-nav { display: flex; justify-content: space-between; gap: 8px; margin-top: 16px; padding-top: 10px; border-top: 1px solid var(--border, rgba(15,23,42,.14)); }
#mx .mx-nav button { appearance: none; border: 1px solid var(--border-strong, rgba(15,23,42,.24)); background: var(--hover-bg, rgba(15,23,42,.05)); color: var(--ink, #0f172a); font: 600 12px ${UI_FONT}; padding: 7px 10px; cursor: pointer; }
#mx .mx-nav button:hover { background: #00378B; color: #fff; border-color: #00378B; }
#mx .mx-nav button:disabled { opacity: .35; cursor: default; background: none; color: var(--ink-muted); border-color: var(--border); }

/* ---- near-full-screen step-by-step component & diagram lightbox ---- */
#mx-lb { position: fixed; inset: 0; z-index: 55; background: rgba(10, 16, 28, 0.82); display: flex; align-items: center; justify-content: center; padding: 2vh 2vw; font-family: ${UI_FONT}; }
#mx-lb.off { display: none; }
#mx-lb .lb-box { position: relative; width: 96vw; height: 94vh; background: #ffffff; color: #0f172a; border: 1px solid rgba(15,23,42,.28); display: flex; flex-direction: column; overflow: hidden; }
#mx-lb .lb-head { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 11px 18px; border-bottom: 1px solid rgba(15,23,42,.14); background: #f8fafc; flex-shrink: 0; }
#mx-lb .lb-title { font-size: 16px; font-weight: 700; color: #0f172a; }
#mx-lb .lb-meta { font: 500 12px ui-monospace, Consolas, monospace; color: #00378B; margin-top: 2px; }
#mx-lb .lb-cnt { font: 700 13px ui-monospace, Consolas, monospace; color: #526075; white-space: nowrap; }
#mx-lb .lb-stage { position: relative; flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; background: #ffffff; padding: 10px 58px; overflow: hidden; }
#mx-lb .lb-stage img { max-width: 100%; max-height: 100%; width: auto; height: auto; object-fit: contain; display: block; }
#mx-lb .lb-arrow { position: absolute; top: 50%; transform: translateY(-50%); width: 44px; height: 72px; border: 1px solid rgba(15,23,42,.22); background: rgba(255,255,255,.94); color: #0f172a; font-size: 26px; line-height: 1; cursor: pointer; display: grid; place-items: center; }
#mx-lb .lb-arrow:hover { background: #00378B; color: #fff; border-color: #00378B; }
#mx-lb .lb-arrow.prev { left: 10px; }
#mx-lb .lb-arrow.next { right: 10px; }
#mx-lb .lb-foot { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 11px 18px; border-top: 1px solid rgba(15,23,42,.14); background: #f8fafc; flex-shrink: 0; }
#mx-lb .lb-desc { font-size: 13.5px; line-height: 1.45; color: #334155; flex: 1; }
#mx-lb .lb-btns { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
#mx-lb .lb-btn { appearance: none; height: 36px; padding: 0 14px; border: 1px solid rgba(15,23,42,.26); background: #fff; color: #0f172a; font: 600 13px ${UI_FONT}; cursor: pointer; white-space: nowrap; }
#mx-lb .lb-btn:hover { background: #00378B; color: #fff; border-color: #00378B; }
#mx-lb .lb-btn.pri { background: #00378B; color: #fff; border-color: #00378B; }
#mx-lb .lb-btn.pri:hover { opacity: .9; }
#mx-lb .lb-btn.close { background: #0f172a; color: #fff; border-color: #0f172a; }
@media (max-width: 700px) {
  #mx .mx-col { top: auto; width: 100%; height: 58vh; padding: 16px 18px 12px; border-right: 0; border-top: 1px solid var(--border, rgba(15,23,42,.14)); transform: translateY(10px); }
  #mx .mx-brand img { height: 36px; }
  #mx .mx-desc { margin-top: 10px; }
  #mx .mx-body { margin-top: 12px; }
  #mx-lb .lb-foot { flex-direction: column; align-items: stretch; }
  #mx-lb .lb-stage { padding: 8px 42px; }
}
`;

// ---------------------------------------------------------------------------------------------------------------------
// Gear drawing: involute-looking trapezoid teeth. Same module on both gears so they mesh; the small gear turns
// 40/14 times faster, the other way. The big gear's hub carries a 12-hole bolt circle, a nod to the actuator flange.
// ---------------------------------------------------------------------------------------------------------------------
function gearD(teeth, rp, m, phase) {
  const ra = rp + m, rf = rp - 1.25 * m, st = TAU / teeth;
  const P = (r, a) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  let d = '';
  for (let i = 0; i < teeth; i++) {
    const c = phase + i * st;
    d += (i ? ' L ' : 'M ') + P(rf, c - 0.5 * st) + ` A ${rf} ${rf} 0 0 1 ` + P(rf, c - 0.25 * st) + ' L ' + P(ra, c - 0.11 * st)
      + ` A ${ra} ${ra} 0 0 1 ` + P(ra, c + 0.11 * st) + ' L ' + P(rf, c + 0.25 * st);
  }
  return d + ` A ${rf} ${rf} 0 0 1 ` + P(rf, phase - 0.5 * st + TAU) + ' Z';
}
const circ = (cls, x, y, r) => `<circle class="${cls}" cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${r}"/>`;
function gearSVG() {
  const m = 10, zB = 40, zS = 14, rB = zB * m / 2, rS = zS * m / 2;
  const ac = -36 * Math.PI / 180;                                   // line of centres: a big-gear tooth sits on it
  const sx = (rB + rS) * Math.cos(ac), sy = (rB + rS) * Math.sin(ac);
  const phS = ac + Math.PI + Math.PI / zS;                          // small gear shows a gap towards the big gear
  let big = `<path class="g-big" d="${gearD(zB, rB, m, ac)}"/>` + circ('g-big', 0, 0, 170) + circ('g-big', 0, 0, 78) + circ('g-big', 0, 0, 30);
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + TAU / 12; big += circ('g-big', 124 * Math.cos(a), 124 * Math.sin(a), 32); }
  for (let i = 0; i < 12; i++) { const a = i * TAU / 12; big += circ('g-big', 55 * Math.cos(a), 55 * Math.sin(a), 5); }
  let small = `<path class="g-small" d="${gearD(zS, rS, m, phS)}"/>` + circ('g-small', 0, 0, 34) + circ('g-small', 0, 0, 12);
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8; small += circ('g-small', 22 * Math.cos(a), 22 * Math.sin(a), 3.2); }
  return {
    ratio: zB / zS, sx, sy,
    html: `<svg viewBox="-500 -500 1000 1000" aria-hidden="true">
      <line class="g-cl" x1="-300" y1="0" x2="300" y2="0"/><line class="g-cl" x1="0" y1="-300" x2="0" y2="300"/>
      <g id="ix-gB">${big}</g><g id="ix-gS" transform="translate(${sx.toFixed(2)} ${sy.toFixed(2)})">${small}</g></svg>`,
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Sound: a soft pad, gear ticks while the gears spin up, a low "clunk" when they lock, a chime for the logo, a menu click.
// ---------------------------------------------------------------------------------------------------------------------
function createAudio() {
  const AC = new (window.AudioContext || window.webkitAudioContext)();
  const comp = AC.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
  const master = AC.createGain(); master.gain.value = 0.8; master.connect(comp); comp.connect(AC.destination);
  const verb = AC.createConvolver(); const len = AC.sampleRate * 2.4, ir = AC.createBuffer(2, len, AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
  verb.buffer = ir; const vg = AC.createGain(); vg.gain.value = 0.45; verb.connect(vg); vg.connect(master);
  const noise = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const out = (node, wet = 0.35) => { const d = AC.createGain(); d.gain.value = 1 - wet * 0.5; node.connect(d); d.connect(master); const w = AC.createGain(); w.gain.value = wet; node.connect(w); w.connect(verb); };
  const env = (g, t, a, peak, dur) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); };
  function tone(f, t, dur, { type = 'sine', vol = 0.1, attack = 0.005, wet = 0.4, glide = 0 } = {}) {
    const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur * 0.6);
    env(g, t, attack, vol, dur); o.connect(g); out(g, wet); o.start(t); o.stop(t + dur + 0.05);
  }
  function burst(t, f, q, vol, dur, wet = 0.25) {
    const s = AC.createBufferSource(); s.buffer = noise; const bp = AC.createBiquadFilter(), g = AC.createGain();
    bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; env(g, t, 0.002, vol, dur); s.connect(bp); bp.connect(g); out(g, wet); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  return {
    AC, master,
    now: () => AC.currentTime,
    pad(t, dur) {
      [130.8, 196.0, 246.9, 329.6].forEach((f) => [-5, 5].forEach((dt) => {
        const o = AC.createOscillator(), g = AC.createGain(), lp = AC.createBiquadFilter();
        o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt; lp.type = 'lowpass'; lp.frequency.value = 700;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.014, t + dur * 0.35); g.gain.linearRampToValueAtTime(0, t + dur);
        o.connect(lp); lp.connect(g); out(g, 0.6); o.start(t); o.stop(t + dur + 0.1);
      }));
    },
    tick(t, vol = 0.05) { burst(t, 3200 + Math.random() * 600, 9, vol, 0.03, 0.2); tone(2600, t, 0.05, { vol: vol * 0.25, wet: 0.2 }); },
    clunk(t) { tone(95, t, 0.5, { vol: 0.32, glide: 52, wet: 0.3 }); burst(t, 900, 1.2, 0.12, 0.09, 0.3); tone(1318.5, t + 0.01, 1.4, { vol: 0.025, wet: 0.6 }); },
    chime(t) { [783.99, 1174.66, 1567.98, 2349.32].forEach((f, i) => tone(f, t + i * 0.08, 2.4 - i * 0.3, { vol: 0.045 / (1 + i * 0.5), wet: 0.65 })); },
    swell(t) { tone(196, t, 2.6, { type: 'triangle', vol: 0.05, attack: 0.9, wet: 0.6 }); tone(293.66, t, 2.6, { type: 'triangle', vol: 0.035, attack: 0.9, wet: 0.6 }); },
    select() { const t = AC.currentTime; tone(880, t, 0.25, { vol: 0.05, wet: 0.35 }); tone(1320, t + 0.06, 0.35, { vol: 0.035, wet: 0.4 }); },
    fadeOut(sec = 0.8) { const t = AC.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(0, t + sec); },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
export function createIntroMenu({
  playIntro = true, soundOn = () => true, walk = () => ({}), mujoco = () => null,
  onIntroDone, onOpen, onStart, onCamera, onMotion, onParts, onCadLine, onCover,
} = {}) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const touch = matchMedia('(pointer: coarse)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const A = (el, kf, opt) => el.animate(kf, Object.assign({ fill: 'forwards', easing: 'ease-out' }, opt));
  let snd = null;
  const audio = () => { if (!snd && soundOn()) { try { snd = createAudio(); } catch (e) { snd = null; } } if (snd && snd.AC.state !== 'running') snd.AC.resume().catch(() => {}); return soundOn() ? snd : null; };

  // ---- intro DOM (institutional UA logo only; no personal name or logo) ----
  const ix = document.createElement('div'); ix.id = 'ix';
  ix.innerHTML = `
    <div id="ix-bg" class="ix-layer"></div>
    <section id="ix-ua" class="ix-layer" aria-label="Universidad del Atlántico">
      <img src="./UA_Logo_Institucional.svg" alt="Universidad del Atlántico"><div class="wait">Cargando…</div>
    </section>
    <div id="ix-gate" class="ix-layer" tabindex="0" role="button" aria-label="Comenzar">
      <div><div class="k">${touch ? 'Toca la pantalla para comenzar' : 'Presiona cualquier tecla para comenzar'}</div><div class="s">${soundOn() ? 'Con sonido' : 'Sin sonido'}</div></div>
      <div id="ix-load"><div class="bar"><i></i></div><div class="t">Cargando 0 %</div></div>
    </div>
    <div id="ix-skip">${touch ? 'Omitir' : 'Omitir (Esc)'}</div>`;
  document.body.appendChild(ix);
  const $ = (s) => ix.querySelector(s);

  // ---- menu DOM ----
  const mx = document.createElement('div'); mx.id = 'mx'; mx.className = 'off';
  mx.innerHTML = `
    <div class="mx-col" role="dialog" aria-label="Menú principal">
      <div class="mx-brand"><img src="./UA_Logo_Institucional.svg" alt="Universidad del Atlántico"><div><div class="t">Exo6DOF · Rev J</div><div class="u">Universidad del Atlántico</div></div></div>
      <div class="mx-desc">Exoesqueleto activo de 6 grados de libertad (pitch + hip yaw) — diseño, CAD, electrónica y validación.</div>
      <button class="mx-start">Iniciar demostración</button>
      <div class="mx-body">
        <nav class="mx-list">${SECTIONS.map((s) => `<button class="mx-item" data-id="${s.id}">${s.label}</button>`).join('')}</nav>
        <article class="mx-sec hide" aria-live="polite"></article>
      </div>
      <div class="mx-foot"><b>Universidad del Atlántico</b> · Ingeniería Mecánica</div>
    </div>`;
  document.body.appendChild(mx);
  const list = mx.querySelector('.mx-list'), sec = mx.querySelector('.mx-sec'), body = mx.querySelector('.mx-body'), startBtn = mx.querySelector('.mx-start');

  // ---- near-full-screen component / diagram lightbox DOM ----
  const lb = document.createElement('div'); lb.id = 'mx-lb'; lb.className = 'off';
  lb.innerHTML = `
    <div class="lb-box" role="dialog" aria-modal="true" aria-label="Visor de componentes y diagramas">
      <div class="lb-head">
        <div><div class="lb-title"></div><div class="lb-meta"></div></div>
        <div class="lb-cnt"></div>
      </div>
      <div class="lb-stage">
        <button class="lb-arrow prev" title="Anterior (←)">‹</button>
        <img alt="" />
        <button class="lb-arrow next" title="Siguiente (→)">›</button>
      </div>
      <div class="lb-foot">
        <div class="lb-desc"></div>
        <div class="lb-btns">
          <button class="lb-btn" data-lb="prev">← Anterior</button>
          <button class="lb-btn pri" data-lb="next">Siguiente →</button>
          <button class="lb-btn" data-lb="cad3d" style="display:none">Ver pieza 3D</button>
          <button class="lb-btn close" data-lb="close">✕ Volver</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(lb);
  let lbDeck = null, lbIdx = 0;
  function renderLightbox() {
    if (!lbDeck || !lbDeck.length) return;
    const item = lbDeck[lbIdx];
    lb.querySelector('.lb-title').textContent = item.title;
    lb.querySelector('.lb-meta').textContent = item.meta || '';
    lb.querySelector('.lb-cnt').textContent = `${lbIdx + 1} / ${lbDeck.length}`;
    const img = lb.querySelector('.lb-stage img');
    img.src = item.img;
    img.alt = item.title;
    lb.querySelector('.lb-desc').textContent = item.desc || '';
    const b3d = lb.querySelector('[data-lb="cad3d"]');
    b3d.style.display = item.partId && onParts ? '' : 'none';
  }
  function openLightbox(deckName, startIdx = 0) {
    lbDeck = deckName === 'structure' ? STRUCTURE_DECK : (deckName === 'mujoco' ? MUJOCO_DECK : COMPONENT_DECK);
    lbIdx = ((startIdx % lbDeck.length) + lbDeck.length) % lbDeck.length;
    renderLightbox();
    lb.classList.remove('off');
  }
  function closeLightbox() { lb.classList.add('off'); lbDeck = null; }
  function stepLightbox(dir) {
    if (!lbDeck) return;
    lbIdx = (lbIdx + dir + lbDeck.length) % lbDeck.length;
    renderLightbox();
  }
  lb.querySelector('.lb-arrow.prev').addEventListener('click', () => { click(); stepLightbox(-1); });
  lb.querySelector('.lb-arrow.next').addEventListener('click', () => { click(); stepLightbox(+1); });
  lb.querySelector('[data-lb="prev"]').addEventListener('click', () => { click(); stepLightbox(-1); });
  lb.querySelector('[data-lb="next"]').addEventListener('click', () => { click(); stepLightbox(+1); });
  lb.querySelector('[data-lb="close"]').addEventListener('click', () => { click(); closeLightbox(); });
  lb.querySelector('[data-lb="cad3d"]').addEventListener('click', () => {
    click();
    const pid = lbDeck && lbDeck[lbIdx] && lbDeck[lbIdx].partId;
    closeLightbox();
    if (pid && onParts) onParts(pid);
  });
  lb.addEventListener('click', (e) => { if (e.target === lb) closeLightbox(); });

  // ---- state ----
  let phase = playIntro ? 'gate' : 'done';      // gate -> intro -> done
  let menuOpen = false, secOpen = null, run = 0;
  let ready = false, failed = false, readyWaiters = [];
  const whenReady = () => (ready || failed ? Promise.resolve() : new Promise((r) => readyWaiters.push(r)));
  if (!playIntro) ix.classList.add('gone');

  async function play() {
    const me = ++run, ok = () => me === run && phase === 'intro';
    $('#ix-skip').classList.add('on');
    // Universidad del Atlántico institutional logo
    ix.classList.add('light');
    A($('#ix-ua'), [{ opacity: 0 }, { opacity: 1 }], { duration: 600 });
    A($('#ix-ua img'), [{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: 250 });
    setTimeout(() => { const s2 = audio(); if (ok() && s2) s2.chime(s2.now()); }, 400);
    await wait(2400); if (!ok()) return;
    finish();
  }

  async function finish() {
    if (phase !== 'intro') return;
    run++;
    $('#ix-skip').classList.remove('on');
    if (!ready && !failed) {
      // still loading: stay on the logo screen with a quiet note
      ix.getAnimations({ subtree: true }).forEach((a) => a.finish());
      ix.classList.add('light'); $('#ix-ua').style.opacity = 1; $('#ix-ua img').style.opacity = 1;
      $('#ix-ua .wait').style.opacity = 1;
      await whenReady();
    }
    phase = 'done';
    if (snd) { const old = snd; snd = null; old.fadeOut(1.2); setTimeout(() => old.AC.close().catch(() => {}), 1400); }   // menu click gets a fresh context
    if (failed) { ix.classList.add('gone'); return; }           // the page's own loader shows the error
    if (onIntroDone) onIntroDone();
    openMenu();
    A(ix, [{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: 'ease-in-out' }).finished.then(() => ix.classList.add('gone'));
  }

  function start() {
    if (phase !== 'gate') return;
    phase = 'intro';
    const g = $('#ix-gate'); g.style.opacity = 0; setTimeout(() => g.remove(), 550);
    play();
  }
  $('#ix-gate').addEventListener('click', start);
  $('#ix-skip').addEventListener('click', () => finish());

  // ---- menu ----
  const table = (rows) => `<table class="mx-tab">${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>`;
  function factsHTML(s) {
    let facts = s.facts;
    if (facts === 'validation') {
      const mj = mujoco();
      facts = [
        ['Piezas Rev J', '516 (372 nuevas/modificadas, 134 cables)'],
        ['Barridos cadera / yaw', '−25°..+110° y ±30° (15 posturas)'],
        ['Masa CAD Rev J', '66,11 kg (asignación dinámica 70 kg)'],
      ];
      if (mj && mj.summaryRows) facts = facts.concat(mj.summaryRows);
      else facts.push(['MuJoCo 4.2', 'Suite de física temprana (Exo6DOF/mujoco)']);
    }
    return facts ? table(facts) : '';
  }
  function actionsHTML(s) {
    if (!s.actions || !s.actions.length) return '';
    return `<div style="display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 6px;">${
      s.actions.map((a, i) => `<button class="mx-act${a.primary ? ' mx-act-pri' : ''}" data-idx="${i}" style="border:1px solid var(--border-strong);background:var(--hover-bg);color:var(--ink);font:500 11.5px/1 ${UI_FONT};padding:7px 9px;cursor:pointer;">${a.label}</button>`).join('')
    }</div>`;
  }
  function diagramCardHTML(s) {
    if (!s.diagramCard) return '';
    return `<div class="mx-dcard" data-deck="${s.diagramCard.openDeck}" data-idx="${s.diagramCard.startIdx || 0}" title="Abrir diagrama a pantalla completa">
      <img src="${s.diagramCard.img}" alt="${s.diagramCard.caption}" />
      <div class="cap">⤢ ${s.diagramCard.caption}</div>
    </div>`;
  }
  function deckChipsHTML(s) {
    if (s.deckPreview !== 'components') return '';
    return `<div class="mx-chips">${
      COMPONENT_DECK.map((c, i) => `<button class="mx-chip" data-chip="${i}">${i + 1}. ${c.title.split('—')[0].trim()}</button>`).join('')
    }</div>`;
  }
  function showSection(id) {
    const sIdx = SECTIONS.findIndex((x) => x.id === id);
    const s = SECTIONS[sIdx]; if (!s) return;
    secOpen = id;
    const prevSec = sIdx > 0 ? SECTIONS[sIdx - 1] : null;
    const nextSec = sIdx < SECTIONS.length - 1 ? SECTIONS[sIdx + 1] : null;
    sec.innerHTML = `<button class="mx-back">← Volver al menú</button><h2 class="mx-h2">${s.label}</h2>`
      + (s.credits ? CREDITS_HTML : '')
      + (s.keys ? table(s.keys.map(([k, v]) => [`<kbd>${k}</kbd>`, v])) : '')
      + (s.body || []).map((p) => `<p class="mx-p">${p}</p>`).join('')
      + diagramCardHTML(s)
      + actionsHTML(s)
      + deckChipsHTML(s)
      + factsHTML(s)
      + `<div class="mx-nav">
           <button data-nav="prev" ${prevSec ? '' : 'disabled'}>← ${prevSec ? prevSec.label.split('.')[0] + '. Anterior' : 'Inicio'}</button>
           <button data-nav="next" ${nextSec ? '' : 'disabled'}>${nextSec ? 'Siguiente (' + nextSec.label.split('.')[0] + ') →' : 'Fin'}</button>
         </div>`;
    list.classList.add('hide'); sec.classList.remove('hide'); body.scrollTop = 0;
    sec.querySelector('.mx-back').addEventListener('click', backToList);
    const dcard = sec.querySelector('.mx-dcard');
    if (dcard) dcard.addEventListener('click', () => { click(); openLightbox(dcard.dataset.deck, Number(dcard.dataset.idx)); });
    sec.querySelectorAll('.mx-chip').forEach((ch) => {
      ch.addEventListener('click', () => { click(); openLightbox('components', Number(ch.dataset.chip)); });
    });
    sec.querySelectorAll('.mx-act').forEach((btn) => {
      btn.addEventListener('click', () => {
        click();
        const a = s.actions[Number(btn.dataset.idx)];
        if (!a) return;
        if (a.openUrl) { window.location.href = a.openUrl; return; }
        if (a.openDeck) { openLightbox(a.openDeck, a.startIdx || 0); return; }
        if (a.motion && onMotion) onMotion(a.motion);
        if (a.cam && onCamera) onCamera(a.cam);
        if (a.openParts && onParts) onParts(a.openParts);
        if (a.toggleCadLine && onCadLine) onCadLine();
        if (a.toggleCover && onCover) onCover();
      });
    });
    const navPrev = sec.querySelector('[data-nav="prev"]');
    const navNext = sec.querySelector('[data-nav="next"]');
    if (navPrev && prevSec) navPrev.addEventListener('click', () => { click(); showSection(prevSec.id); });
    if (navNext && nextSec) navNext.addEventListener('click', () => { click(); showSection(nextSec.id); });
    sec.querySelector('.mx-back').focus({ preventScroll: true });
    if (s.motion && onMotion) onMotion(s.motion);
    if (s.cam && onCamera) onCamera(s.cam);
  }
  function backToList() {
    if (!secOpen) return;
    const prev = secOpen; secOpen = null;
    sec.classList.add('hide'); list.classList.remove('hide'); body.scrollTop = 0;
    const b = list.querySelector(`[data-id="${prev}"]`); if (b) b.focus({ preventScroll: true });
    if (onCamera) onCamera('hero');
  }
  const click = () => { const s = audio(); if (s) s.select(); };
  list.addEventListener('click', (e) => { const b = e.target.closest('.mx-item'); if (!b) return; click(); showSection(b.dataset.id); });
  startBtn.addEventListener('click', () => { click(); closeMenu(); });

  function openMenu() {
    if (menuOpen) return;
    menuOpen = true; secOpen = null;
    sec.classList.add('hide'); list.classList.remove('hide');
    document.body.classList.add('in-menu');
    mx.classList.remove('off'); void mx.offsetWidth; mx.classList.add('on');
    setTimeout(() => { if (menuOpen && !touch) startBtn.focus({ preventScroll: true }); }, 300);
    if (onOpen) onOpen();
  }
  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false; secOpen = null;
    mx.classList.remove('on'); document.body.classList.remove('in-menu');
    setTimeout(() => { if (!menuOpen) mx.classList.add('off'); }, 450);
    if (document.activeElement && mx.contains(document.activeElement)) document.activeElement.blur();
    if (onStart) onStart();
  }

  window.addEventListener('keydown', (e) => {
    if (lbDeck) {
      if (e.key === 'Escape') { closeLightbox(); e.preventDefault(); return; }
      if (e.key === 'ArrowRight') { stepLightbox(+1); e.preventDefault(); return; }
      if (e.key === 'ArrowLeft') { stepLightbox(-1); e.preventDefault(); return; }
      return;
    }
    if (phase === 'gate') { if (!e.repeat) start(); e.preventDefault(); return; }
    if (phase === 'intro') { if (e.key === 'Escape' || e.key === 'Enter') finish(); e.preventDefault(); return; }
    if (!menuOpen) return;
    if (e.key === 'Escape') { if (secOpen) backToList(); e.preventDefault(); return; }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !secOpen) {
      const items = [startBtn, ...list.querySelectorAll('.mx-item')];
      const i = items.indexOf(document.activeElement);
      const n = e.key === 'ArrowDown' ? (i + 1) % items.length : (i <= 0 ? items.length - 1 : i - 1);
      items[n].focus(); e.preventDefault();
    }
  });

  return {
    setProgress(p) { const bar = ix.querySelector('#ix-load i'), t = ix.querySelector('#ix-load .t'); if (bar) bar.style.width = `${p}%`; if (t) t.textContent = `Cargando ${p} %`; },
    setReady() { ready = true; this.setProgress(100); const t = ix.querySelector('#ix-load .t'); if (t) t.textContent = 'Listo'; readyWaiters.splice(0).forEach((r) => r()); },
    setFailed() { failed = true; readyWaiters.splice(0).forEach((r) => r()); if (phase === 'gate') ix.classList.add('gone'); },
    inIntro: () => phase !== 'done',
    isOpen: () => menuOpen,
    openMenu, closeMenu,
  };
}
