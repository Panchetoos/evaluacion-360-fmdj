/* =====================================================================
 *  Evaluación 360° · Fundación Mariana de Jesús
 *  app.js — captura del formulario, render dinámico de competencias,
 *  cálculo de puntajes y envío al backend (Google Apps Script).
 *
 *  Las competencias, la escala (A/B/C/D/No desarrollada) y los tipos de
 *  evaluador provienen del "Diccionario de Competencias FMDJ" y de la
 *  metodología de Evaluación 360° (Martha Alles) del cuaderno NotebookLM.
 * ===================================================================== */

/* ---------------------------------------------------------------------
 * ⬇⬇⬇  CONFIGURACIÓN — PEGAR AQUÍ LA URL DEL BACKEND  ⬇⬇⬇
 * Reemplace el valor de abajo por la URL que Google Apps Script le
 * entregue al desplegar el script como "Aplicación Web".
 * EJEMPLO: "https://script.google.com/macros/s/AKfycb.../exec"
 * --------------------------------------------------------------------- */
const GOOGLE_APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzDq-xILtsV0dXd_eD_6_pYjfn8Xd1h2JbSQaPMF0SpLCc1zs5y16qvwL4x0QHpJj196g/exec";
/* ⬆⬆⬆  FIN DE LA CONFIGURACIÓN  ⬆⬆⬆ */


/* =====================================================================
 *  MODELO DE COMPETENCIAS (según el Diccionario de Competencias FMDJ)
 * ===================================================================== */

// Escala de grados — valor porcentual asociado para el procesamiento numérico.
const GRADOS = [
  { valor: "A", etiqueta: "A · Excepcional",            pct: 100 },
  { valor: "B", etiqueta: "B · Superior",               pct: 75  },
  { valor: "C", etiqueta: "C · Sólido / Competente",    pct: 50  },
  { valor: "D", etiqueta: "D · Mínimo de suficiencia",  pct: 25  },
  { valor: "N", etiqueta: "No desarrollada",            pct: 0   }
];

// Frecuencia de manifestación de la conducta (pondera el grado observado).
const FRECUENCIAS = [
  { valor: "siempre",        etiqueta: "Siempre",            pct: 100 },
  { valor: "frecuentemente", etiqueta: "Frecuentemente",     pct: 75  },
  { valor: "mitad",          etiqueta: "La mitad del tiempo",pct: 50  },
  { valor: "ocasionalmente", etiqueta: "Ocasionalmente",     pct: 25  }
];

// Etiquetas legibles de cada nivel de gestión.
const ETIQUETAS_NIVEL = {
  directivo: "Personal Directivo",
  mandos_medios: "Mandos Medios",
  operativo: "Personal Operativo",
  servicios_generales: "Personal de Servicios Generales",
  servicios_salud: "Personal de Servicios de Salud"
};

/* ---------------------------------------------------------------------
 * CATÁLOGO DE CARGOS → NIVEL DE GESTIÓN
 * Cada cargo queda pre-asignado a su nivel; al elegirlo en el formulario,
 * las competencias se cargan automáticamente (no hay que elegir el nivel).
 *
 * El "nivel" corresponde al campo "Nivel de Gestión del cargo" de cada
 * manual de funciones (profesiograma) de la FMDJ.
 *
 * ➕ PARA AGREGAR UN CARGO NUEVO: añada una línea con su nombre y nivel.
 *    "nivel" debe ser uno de:
 *    directivo | mandos_medios | operativo | servicios_generales | servicios_salud
 * --------------------------------------------------------------------- */
const CATALOGO_CARGOS = [
  { nombre: "Analista Administrativo", nivel: "operativo" },
  { nombre: "Asistente Administrativo", nivel: "operativo" },
  { nombre: "Asistente Contable",      nivel: "operativo" },
  { nombre: "Analista Contable",       nivel: "operativo" },
  { nombre: "Contador",                nivel: "mandos_medios" },
  { nombre: "Tesorera",                nivel: "mandos_medios" },
  { nombre: "Auxiliar de Enfermería",  nivel: "servicios_salud" }
];

// Competencias CARDINALES — aplican a todo el personal de la FMDJ.
const COMPETENCIAS_CARDINALES = [
  {
    id: "card_compromiso",
    nombre: "Compromiso y Orientación al Servicio Transformador",
    definicion: "Vivir y actuar con profunda vocación y entrega, identificando y respondiendo proactivamente a las necesidades integrales de las personas y comunidades, guiado por el carisma ignaciano, el legado de María Augusta Urrutia y la justicia social."
  },
  {
    id: "card_integridad",
    nombre: "Integridad y Coherencia",
    definicion: "Actuar de manera consistente, ética y transparente en todas las responsabilidades, alineada con los valores y normativas institucionales, construyendo confianza a través de la coherencia entre lo que se cree, se dice y se hace."
  },
  {
    id: "card_colaboracion",
    nombre: "Colaboración y Trabajo en Red",
    definicion: "Interactuar y trabajar eficazmente con diversos actores (internos, beneficiarios, aliados), compartiendo recursos y conocimientos, valorando la diversidad y construyendo relaciones de confianza que fortalecen el cuerpo institucional."
  },
  {
    id: "card_innovacion",
    nombre: "Innovación y Discernimiento Misional",
    definicion: "Comprender y responder proactivamente a los cambios y desafíos del entorno y de la misión, aplicando reflexión y discernimiento para generar soluciones innovadoras alineadas con la identidad y valores de la Fundación."
  },
  {
    id: "card_dignidad",
    nombre: "Foco en la Dignidad Humana y la Solidaridad",
    definicion: "Reconocer y valorar la dignidad inalienable de cada individuo, con especial atención a los más vulnerables, manifestándose en una acción solidaria orientada a la justicia y el bienestar integral."
  }
];

// Competencias ESPECÍFICAS por nivel de gestión.
const COMPETENCIAS_POR_NIVEL = {
  directivo: {
    etiqueta: "Personal Directivo",
    competencias: [
      { id: "dir_resiliencia",    nombre: "Resiliencia Estratégica", definicion: "Conducir la FMDJ con efectividad a través de entornos de alta incertidumbre, crisis o cambios significativos, transformando la adversidad en oportunidades." },
      { id: "dir_liderazgo",      nombre: "Liderazgo Transformador Ignaciano", definicion: "Guiar, motivar e inspirar a la organización y a los equipos hacia los objetivos estratégicos, fomentando un ambiente de alto desempeño y servicio." },
      { id: "dir_pensamiento",    nombre: "Pensamiento Estratégico (Planificación y Visión de Futuro Organizacional)", definicion: "Analizar la complejidad del entorno interno y externo para formular una visión y estrategias sostenibles de impacto social." },
      { id: "dir_alta_demanda",   nombre: "Gestión Efectiva en Entornos de Alta Demanda", definicion: "Mantener un alto rendimiento personal y de los equipos al enfrentar situaciones de alta exigencia." },
      { id: "dir_direccion",      nombre: "Dirección de Equipos (Conducción y Cohesión de Equipos de Alto Rendimiento)", definicion: "Conformar, integrar, dirigir, motivar y desarrollar equipos de trabajo productivos cohesionados en torno a la misión." },
      { id: "dir_iniciativa",     nombre: "Iniciativa e Innovación", definicion: "Identificar, evaluar y capitalizar nuevas oportunidades, catalizando innovación y alianzas que potencien el impacto y la sostenibilidad." },
      { id: "dir_vision",         nombre: "Visión Estratégica (Alineación y Proyección Institucional)", definicion: "Internalizar y articular con claridad la visión estratégica, asegurando la alineación de todas las acciones organizacionales." },
      { id: "dir_decisiones",     nombre: "Toma de Decisiones de Alto Impacto Institucional", definicion: "Adoptar decisiones significativas, oportunas y complejas con base en análisis profundo y discernimiento sistémico." },
      { id: "dir_comunicacion",   nombre: "Comunicación Estratégica", definicion: "Planificar y ejecutar estrategias de comunicación que transmitan la visión de manera clara e influyente, inspirando compromiso y confianza." }
    ]
  },
  mandos_medios: {
    etiqueta: "Mandos Medios",
    competencias: [
      { id: "mm_desarrollo",     nombre: "Desarrollo de Talentos (Cura Personalis)", definicion: "Fomentar activamente el crecimiento integral y la autonomía de los colaboradores mediante delegación, acompañamiento y mentoría." },
      { id: "mm_fortaleza",      nombre: "Fortaleza y Tolerancia a la Presión de Trabajo", definicion: "Mantener la efectividad, la serenidad y el compromiso misional en situaciones de alta exigencia." },
      { id: "mm_planificacion",  nombre: "Planificación y Organización para la Misión", definicion: "Definir prioridades, establecer objetivos claros y organizar recursos para alcanzar los resultados misionales esperados." },
      { id: "mm_colaboracion",   nombre: "Colaboración y Construcción de Equipo", definicion: "Trabajar de manera coordinada y corresponsable, fomentando un espíritu de comunión y gestionando diferencias de forma constructiva." },
      { id: "mm_conocimientos",  nombre: "Conocimientos Técnicos (Dominio Técnico y Aplicación Misional)", definicion: "Poseer, actualizar y aplicar con excelencia los conocimientos técnicos, orientándolos al servicio de la misión." },
      { id: "mm_crisis",         nombre: "Manejo de Crisis", definicion: "Liderar y gestionar situaciones de alta complejidad protegiendo la integridad de las personas y la continuidad del impacto misional." },
      { id: "mm_resultados",     nombre: "Orientación a los Resultados con Calidad", definicion: "Compromiso constante con la excelencia y el impacto significativo en el servicio a las personas, estableciendo objetivos medibles." },
      { id: "mm_comunicacion",   nombre: "Comunicación Eficaz (Diálogo Constructivo)", definicion: "Transmitir y recibir información de manera clara, adaptándose a diversos interlocutores y facilitando el diálogo y la alineación." },
      { id: "mm_entrepreneurial",nombre: "Iniciativa y Adaptabilidad Misional (Entrepreneurial)", definicion: "Identificar y responder proactivamente a las necesidades del entorno y de la misión, diseñando soluciones innovadoras." }
    ]
  },
  operativo: {
    etiqueta: "Personal Operativo",
    competencias: [
      { id: "op_orientacion",   nombre: "Orientación al Cliente-Beneficiario", definicion: "Actuar con sensibilidad y diligencia ante las necesidades de los beneficiarios, promoviendo su dignidad integral." },
      { id: "op_analitico",     nombre: "Pensamiento Analítico (Discernimiento Analítico para la Misión)", definicion: "Comprender las situaciones y desafíos de su tarea aplicando un razonamiento lógico para priorizar e identificar causas y consecuencias." },
      { id: "op_colaboracion",  nombre: "Colaboración Fraterna en la Misión", definicion: "Trabajar de manera coordinada fomentando un espíritu de comunión y de cuerpo, orientando el trabajo a objetivos comunes." },
      { id: "op_credibilidad",  nombre: "Credibilidad Técnica (Excelencia Técnica al Servicio de la Misión)", definicion: "Demostrar y aplicar consistentemente los conocimientos técnicos, asegurando la calidad del servicio." },
      { id: "op_fortaleza",     nombre: "Fortaleza y Temple en el Servicio", definicion: "Mantener un desempeño efectivo y perseverante ante situaciones de alta exigencia, cuidando las relaciones interpersonales." },
      { id: "op_comunicacion",  nombre: "Comunicación Asertiva", definicion: "Escuchar activamente y expresarse de manera clara y respetuosa con diversos interlocutores." }
    ]
  },
  servicios_generales: {
    etiqueta: "Personal de Servicios Generales",
    competencias: [
      { id: "sg_adaptabilidad", nombre: "Adaptabilidad-Flexibilidad (Ajuste a Necesidades Operativas)", definicion: "Ajustar la propia conducta ante cambios en las tareas asignadas, manteniendo los estándares de desempeño." },
      { id: "sg_equipo",        nombre: "Trabajo en Equipo (Colaboración Efectiva y Apoyo al Compañero)", definicion: "Colaborar activamente con compañeros para el logro de objetivos comunes, compartiendo recursos." },
      { id: "sg_comunicacion",  nombre: "Comunicación Eficaz (Intercambio Claro de Información Operativa)", definicion: "Escuchar atentamente, comprender y transmitir información clara relacionada con sus tareas, previniendo errores." },
      { id: "sg_compromiso",    nombre: "Compromiso (Dedicación, Responsabilidad y Cuidado en el Servicio)", definicion: "Demostrar un alto sentido de responsabilidad hacia las tareas, las normas de seguridad y los valores de la FMDJ." }
    ]
  },
  servicios_salud: {
    etiqueta: "Personal de Servicios de Salud",
    competencias: [
      { id: "ss_comunicacion",  nombre: "Comunicación Efectiva y Compasiva", definicion: "Escuchar activamente y comunicar orientándose al bienestar integral, manejando información sensible con discreción y empatía." },
      { id: "ss_conocimientos", nombre: "Conocimiento Técnico y Aplicación al Servicio", definicion: "Dominar y aplicar conocimientos técnicos para garantizar una atención de calidad, segura y humanizada." },
      { id: "ss_orientacion",   nombre: "Orientación al Beneficiario y la Comunidad", definicion: "Identificar, comprender, acoger y responder proactivamente a las necesidades, promoviendo la dignidad de las personas." },
      { id: "ss_dinamismo",     nombre: "Dinamismo y Entrega Misional", definicion: "Mantener un alto nivel de energía traduciendo la misión en acciones concretas con perseverancia y calidad." }
    ]
  }
};


/* =====================================================================
 *  RENDERIZADO DE LA INTERFAZ
 * ===================================================================== */

/** Construye el bloque HTML de una competencia con sus controles. */
function crearBloqueCompetencia(comp, indice) {
  const wrap = document.createElement("div");
  wrap.className = "competencia";
  wrap.dataset.compId = comp.id;
  wrap.dataset.compNombre = comp.nombre;

  const gradosHTML = GRADOS.map((g, i) => `
    <input type="radio" id="${comp.id}_${g.valor}" name="grado_${comp.id}" value="${g.valor}" ${i === 0 ? 'required' : ''} />
    <label for="${comp.id}_${g.valor}">${g.etiqueta}</label>
  `).join("");

  const frecHTML = FRECUENCIAS.map(f => `<option value="${f.valor}">${f.etiqueta}</option>`).join("");

  wrap.innerHTML = `
    <h3>${indice}. ${comp.nombre}</h3>
    <p class="definicion">${comp.definicion}</p>
    <div class="grados" role="radiogroup" aria-label="Grado para ${comp.nombre}">
      ${gradosHTML}
    </div>
    <div class="extra">
      <label>Frecuencia observada
        <select name="frec_${comp.id}">
          <option value="" disabled selected>— Seleccione —</option>
          ${frecHTML}
        </select>
      </label>
      <label>Comentario (opcional)
        <input type="text" name="coment_${comp.id}" placeholder="Evidencia o ejemplo observado…" />
      </label>
    </div>
  `;
  return wrap;
}

/** Renderiza las competencias cardinales (siempre visibles). */
function renderCardinales() {
  const cont = document.getElementById("competencias-cardinales");
  cont.innerHTML = "";
  COMPETENCIAS_CARDINALES.forEach((c, i) => cont.appendChild(crearBloqueCompetencia(c, i + 1)));
}

/** Puebla el desplegable de cargos a partir del catálogo (orden alfabético). */
function poblarCatalogoCargos() {
  const sel = document.getElementById("cargo-select");
  const ordenados = [...CATALOGO_CARGOS].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

  ordenados.forEach(c => {
    const opt = document.createElement("option");
    opt.value = c.nombre;
    opt.textContent = c.nombre;
    opt.dataset.nivel = c.nivel;
    sel.appendChild(opt);
  });

  // Opción para cargos que aún no están catalogados.
  const otro = document.createElement("option");
  otro.value = "__otro__";
  otro.textContent = "➕ Otro cargo (no está en la lista)…";
  sel.appendChild(otro);
}

/** Renderiza las competencias específicas según el nivel elegido. */
function renderEspecificas(nivelKey) {
  const bloque = document.getElementById("bloque-especificas");
  const cont = document.getElementById("competencias-especificas");
  const label = document.getElementById("nivel-label");
  cont.innerHTML = "";

  const nivel = COMPETENCIAS_POR_NIVEL[nivelKey];
  if (!nivel) { bloque.hidden = true; return; }

  label.textContent = "· " + nivel.etiqueta;
  nivel.competencias.forEach((c, i) => cont.appendChild(crearBloqueCompetencia(c, i + 1)));
  bloque.hidden = false;
}


/* =====================================================================
 *  RECOLECCIÓN Y CÁLCULO DE DATOS
 * ===================================================================== */

/** Lee todas las competencias renderizadas y arma su arreglo de respuestas. */
function recolectarCompetencias() {
  const bloques = document.querySelectorAll(".competencia");
  const resultados = [];

  bloques.forEach(b => {
    const id = b.dataset.compId;
    const nombre = b.dataset.compNombre;
    const gradoEl = b.querySelector(`input[name="grado_${id}"]:checked`);
    const frecEl  = b.querySelector(`select[name="frec_${id}"]`);
    const comentEl = b.querySelector(`input[name="coment_${id}"]`);

    const grado = gradoEl ? gradoEl.value : "";
    const frec  = frecEl ? frecEl.value : "";

    const gradoInfo = GRADOS.find(g => g.valor === grado);
    const frecInfo  = FRECUENCIAS.find(f => f.valor === frec);

    // Puntaje ponderado = % del grado × % de la frecuencia (si no hay frecuencia, se usa el grado puro).
    const pctGrado = gradoInfo ? gradoInfo.pct : 0;
    const pctFrec  = frecInfo ? frecInfo.pct : 100;
    const puntaje  = Math.round(pctGrado * (pctFrec / 100));

    resultados.push({
      id,
      competencia: nombre,
      grado,
      grado_pct: pctGrado,
      frecuencia: frec,
      frecuencia_pct: frecInfo ? frecInfo.pct : null,
      puntaje_ponderado: puntaje,
      comentario: comentEl ? comentEl.value.trim() : ""
    });
  });

  return resultados;
}

/** Calcula el promedio general de los puntajes ponderados. */
function calcularPromedio(competencias) {
  if (!competencias.length) return 0;
  const suma = competencias.reduce((acc, c) => acc + c.puntaje_ponderado, 0);
  return Math.round(suma / competencias.length);
}


/* =====================================================================
 *  ENVÍO AL BACKEND
 * ===================================================================== */

const form = document.getElementById("form-evaluacion");
const statusEl = document.getElementById("form-status");
const btnEnviar = document.getElementById("btn-enviar");

// Cambio de CARGO → detecta el nivel automáticamente y carga las competencias.
document.getElementById("cargo-select").addEventListener("change", (e) => {
  const opt = e.target.selectedOptions[0];
  const otroWrap   = document.getElementById("otro-cargo-wrap");
  const otroNombre = document.getElementById("cargo-otro-nombre");
  const nivelManual = document.getElementById("nivel-manual");
  const nivelInfo  = document.getElementById("nivel-detectado");

  if (e.target.value === "__otro__") {
    // Cargo no catalogado: se solicita nombre + nivel de forma manual.
    otroWrap.hidden = false;
    otroNombre.required = true;
    nivelManual.required = true;
    nivelInfo.hidden = true;
    renderEspecificas(""); // limpia hasta que el usuario elija el nivel
  } else {
    // Cargo del catálogo: el nivel se asigna automáticamente.
    otroWrap.hidden = true;
    otroNombre.required = false;
    nivelManual.required = false;
    const nivel = opt.dataset.nivel;
    nivelInfo.hidden = false;
    nivelInfo.textContent = "Nivel de gestión detectado automáticamente: " + (ETIQUETAS_NIVEL[nivel] || nivel);
    renderEspecificas(nivel);
  }
});

// Para un "Otro cargo": al elegir el nivel manual se cargan sus competencias.
document.getElementById("nivel-manual").addEventListener("change", (e) => {
  renderEspecificas(e.target.value);
});

form.addEventListener("submit", async (event) => {
  // Previene la recarga / navegación por defecto del formulario.
  event.preventDefault();
  statusEl.className = "status";
  statusEl.textContent = "";

  // Validación nativa del navegador.
  if (!form.checkValidity()) {
    form.reportValidity();
    statusEl.className = "status err";
    statusEl.textContent = "Por favor complete los campos obligatorios y califique todas las competencias.";
    return;
  }

  // Recopila los datos del formulario.
  const fd = new FormData(form);
  const competencias = recolectarCompetencias();

  // Resuelve el cargo y el nivel: automático desde el catálogo, o manual si es "Otro cargo".
  const cargoSeleccionado = fd.get("evaluado_cargo");
  let cargoFinal, nivelFinal;
  if (cargoSeleccionado === "__otro__") {
    cargoFinal = (fd.get("evaluado_cargo_otro") || "").trim();
    nivelFinal = fd.get("evaluado_nivel_manual") || "";
  } else {
    cargoFinal = cargoSeleccionado;
    const item = CATALOGO_CARGOS.find(c => c.nombre === cargoSeleccionado);
    nivelFinal = item ? item.nivel : "";
  }

  const payload = {
    enviado_en: new Date().toISOString(),
    proceso: {
      periodo: fd.get("periodo"),
      fecha_evaluacion: fd.get("fecha_evaluacion")
    },
    evaluado: {
      nombre: fd.get("evaluado_nombre"),
      cargo: cargoFinal,
      area: fd.get("evaluado_area"),
      identificacion: fd.get("evaluado_id"),
      nivel_gestion: nivelFinal,
      nivel_gestion_etiqueta: ETIQUETAS_NIVEL[nivelFinal] || ""
    },
    evaluador: {
      nombre: fd.get("evaluador_nombre"),
      cargo: fd.get("evaluador_cargo"),
      area: fd.get("evaluador_area"),
      relacion: fd.get("evaluador_relacion")
    },
    competencias: competencias,
    puntaje_general: calcularPromedio(competencias),
    retroalimentacion: {
      fortalezas: fd.get("fortalezas"),
      mejoras: fd.get("mejoras")
    }
  };

  // Verifica que la URL del backend haya sido configurada.
  if (!GOOGLE_APPS_SCRIPT_URL || GOOGLE_APPS_SCRIPT_URL.startsWith("PEGAR_AQUI")) {
    statusEl.className = "status err";
    statusEl.textContent = "⚠ Falta configurar la URL de Google Apps Script en app.js (constante GOOGLE_APPS_SCRIPT_URL).";
    console.warn("Payload listo para enviar:", payload);
    return;
  }

  // Envío mediante fetch() con método POST.
  btnEnviar.disabled = true;
  statusEl.className = "status info";
  statusEl.textContent = "Enviando evaluación…";

  try {
    await fetch(GOOGLE_APPS_SCRIPT_URL, {
      method: "POST",
      // text/plain evita la petición preflight (CORS) hacia Apps Script.
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      // Apps Script responde con redirección; no necesitamos leer el cuerpo.
      mode: "no-cors"
    });

    // Con mode:"no-cors" la respuesta es opaca; asumimos éxito si no hubo excepción.
    statusEl.className = "status ok";
    statusEl.textContent = "✓ ¡Evaluación enviada correctamente! Gracias por su retroalimentación.";
    form.reset();
    document.getElementById("bloque-especificas").hidden = true;
    document.getElementById("competencias-especificas").innerHTML = "";
    document.getElementById("otro-cargo-wrap").hidden = true;
    document.getElementById("nivel-detectado").hidden = true;
  } catch (err) {
    console.error(err);
    statusEl.className = "status err";
    statusEl.textContent = "✗ Ocurrió un error al enviar. Verifique su conexión e intente nuevamente.";
  } finally {
    btnEnviar.disabled = false;
  }
});


/* =====================================================================
 *  INICIALIZACIÓN
 * ===================================================================== */
document.addEventListener("DOMContentLoaded", () => {
  poblarCatalogoCargos();
  renderCardinales();
  document.getElementById("anio").textContent = new Date().getFullYear();
});
