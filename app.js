// MAQUIPRO · STARTER PARA EL ESTUDIANTE
// Conserva el diseño HTML/CSS. Incluye control por voz (A), gestos con MediaPipe (B) y cámara/privacidad (C).
// Todas las acciones son simuladas: nunca controles maquinaria real.
const $ = id => document.getElementById(id);
let tasks=[];
function notify(message){
 const toast=$("toast");toast.textContent=message;toast.classList.add("show");
 setTimeout(()=>toast.classList.remove("show"),2400);
}
function renderTasks(){
 $("taskCount").textContent=`${tasks.length} tareas`;
 const list=$("taskList");list.innerHTML="";
 if(!tasks.length){list.innerHTML='<p class="hint">Todavía no hay tareas registradas.</p>';return}
 tasks.forEach(t=>{const row=document.createElement("div");row.className="taskrow";row.textContent=t;list.appendChild(row)});
}
function executeAction(action,source="Interfaz"){
 const allowed=["Abrir puerta","Cerrar puerta","Iniciar carga","Pausar operación","Detener equipos","Confirmar tarea","Cancelar acción"];
 if(!allowed.includes(action)){notify("Acción no válida");return}
 tasks.push(`${action} · ${source} · ${new Date().toLocaleTimeString("es-ES")}`);
 renderTasks();notify(`Acción registrada: ${action}`);
}
document.querySelectorAll("[data-action]").forEach(b=>b.addEventListener("click",()=>executeAction(b.dataset.action,"Botón")));
document.querySelectorAll(".tab").forEach(tab=>tab.addEventListener("click",()=>{
 document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active",t===tab));
 document.querySelectorAll(".modepanel").forEach(p=>p.classList.remove("active"));
 $(tab.dataset.tab==="voice"?"voicePanel":"handsPanel").classList.add("active");
}));


// Al cambiar de pestaña se apaga el sensor del modo que se abandona
// (privacidad: no dejamos el micrófono ni la cámara encendidos sin usarlos).
document.querySelectorAll(".tab").forEach(tab=>tab.addEventListener("click",()=>{
 if(tab.dataset.tab==="voice") stopCamera();
 else stopVoice();
}));

// Quita tildes, signos y espacios sobrantes para comparar textos.
function normalizar(texto){
 return texto.toLowerCase()
  .normalize("NFD").replace(/[̀-ͯ]/g,"")
  .replace(/[.,;:¡!¿?]/g,"")
  .replace(/\b(el|la|los|las|un|una)\b/g," ") // «abrir la puerta» = «abrir puerta»
  .replace(/\s+/g," ")
  .trim();
}


// =====================================================================
// A · CONTROL POR VOZ (Web Speech API)
// =====================================================================

const micBtn=$("micBtn");
const voiceStatus=$("voiceStatus");
const voiceTranscript=$("voiceTranscript");
const stateVoice=$("stateVoice");

// Frases admitidas (ya normalizadas) y la acción que ejecutan.
const voiceCommands=[
 {frases:["abrir puerta"],                       accion:"Abrir puerta"},
 {frases:["cerrar puerta"],                      accion:"Cerrar puerta"},
 {frases:["iniciar carga"],                      accion:"Iniciar carga"},
 {frases:["pausar operacion","pausar"],          accion:"Pausar operación"},
 {frases:["detener maquina","detener equipos"],  accion:"Detener equipos"},
 {frases:["confirmar tarea"],                    accion:"Confirmar tarea"},
 {frases:["cancelar accion"],                    accion:"Cancelar acción"}
];

// Busca qué acción corresponde a lo que se ha dicho. Devuelve null si no coincide.
function buscarComando(frase){
 const texto=normalizar(frase);
 for(const comando of voiceCommands){
  if(comando.frases.some(f=>texto.includes(f))) return comando.accion;
 }
 return null;
}

function procesarVoz(frase){
 voiceTranscript.textContent=`Has dicho: «${frase.trim()}»`;
 const accion=buscarComando(frase);
 if(accion){
  voiceStatus.textContent=`Comando reconocido: ${accion}`;
  executeAction(accion,"Voz");
 }else{
  voiceStatus.textContent="Comando no reconocido";
  notify("Comando no reconocido. Prueba con uno de los comandos de la lista.");
 }
}

const SpeechRec=window.SpeechRecognition||window.webkitSpeechRecognition;
let recognizer=null;
let quiereEscuchar=false; // true mientras el usuario quiere que el micrófono siga activo
let hayErrorVoz=false;     // para no tapar un mensaje de error con «Reconocimiento detenido»

function marcarMicro(activo){
 micBtn.classList.toggle("listening",activo);
 micBtn.setAttribute("aria-label",activo?"Detener reconocimiento de voz":"Activar reconocimiento de voz");
}

if(SpeechRec){
 recognizer=new SpeechRec();
 recognizer.lang="es-ES";
 recognizer.continuous=true;      // sigue escuchando varias órdenes seguidas
 recognizer.interimResults=false; // solo resultados finales

 recognizer.onstart=()=>{
  hayErrorVoz=false;
  marcarMicro(true);
  voiceStatus.textContent="Escuchando… di un comando";
  stateVoice.textContent="Voz: micrófono activo";
 };

 recognizer.onresult=evento=>{
  // Solo procesamos los resultados nuevos y finales
  for(let i=evento.resultIndex;i<evento.results.length;i++){
   if(evento.results[i].isFinal) procesarVoz(evento.results[i][0].transcript);
  }
 };

 recognizer.onerror=evento=>{
  if(evento.error==="no-speech") return; // silencio: no es un fallo
  quiereEscuchar=false;
  hayErrorVoz=true;
  let mensaje="Error en el reconocimiento: "+evento.error;
  if(evento.error==="not-allowed"||evento.error==="service-not-allowed")
   mensaje="Permiso de micrófono denegado. Usa los botones de prueba.";
  else if(evento.error==="audio-capture")
   mensaje="No se ha encontrado ningún micrófono. Usa los botones de prueba.";
  else if(evento.error==="network")
   mensaje="El reconocimiento necesita conexión con el servicio del navegador. Usa los botones de prueba.";
  voiceStatus.textContent=mensaje;
  stateVoice.textContent="Voz: no disponible";
  notify(mensaje);
 };

 recognizer.onend=()=>{
  // Chrome corta la escucha tras un silencio: si el usuario no la ha detenido, la reanudamos
  if(quiereEscuchar){
   try{recognizer.start();return}catch(e){}
  }
  marcarMicro(false);
  if(!hayErrorVoz){
   voiceStatus.textContent="Reconocimiento detenido";
   stateVoice.textContent="Voz: detenida";
  }
 };

 micBtn.addEventListener("click",()=>{
  if(quiereEscuchar){stopVoice();return}
  quiereEscuchar=true;
  try{recognizer.start()}
  catch(e){voiceStatus.textContent="No se pudo iniciar el micrófono. Inténtalo de nuevo."}
 });
}else{
 // Navegador sin Web Speech API (por ejemplo, Firefox)
 micBtn.disabled=true;
 voiceStatus.textContent="Este navegador no admite reconocimiento de voz";
 voiceTranscript.textContent="Prueba con Chrome o Edge, o utiliza los botones de prueba de abajo.";
 stateVoice.textContent="Voz: no compatible con este navegador";
}

function stopVoice(){
 if(!recognizer||!quiereEscuchar) return;
 quiereEscuchar=false;
 recognizer.stop();
}


// =====================================================================
// B · CONTROL POR GESTOS (MediaPipe Hand Landmarker)
// =====================================================================

const MP_VERSION="0.10.14";
const MP_URL=`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}`;
const MODEL_URL="https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

// Ajustes de rendimiento y de detección
const ANALISIS_MS=66;          // analizar como máximo ~15 fotogramas por segundo
const COOLDOWN_MS=1500;        // pausa mínima entre dos acciones por gesto
const MANTENER_MS=700;         // un gesto fijo debe mantenerse este tiempo
const SWIPE_VENTANA_MS=700;    // tiempo máximo para completar un deslizamiento
const SWIPE_DISTANCIA=0.25;    // desplazamiento mínimo de la muñeca (25 % del ancho)

// Qué acción ejecuta cada gesto
const gestureActions={
 "Deslizar derecha → izquierda":"Abrir puerta",
 "Deslizar izquierda → derecha":"Cerrar puerta",
 "Mano abierta":"Iniciar carga",
 "Manos juntas / cruzadas":"Detener equipos",
 "Pulgar arriba":"Confirmar tarea",
 "Puño cerrado":"Pausar operación"
};

const video=$("cameraVideo");
const canvas=$("handCanvas");
const ctx=canvas.getContext("2d");
const handStatus=$("handStatus");
const stateCamera=$("stateCamera");
const startBtn=$("startCamera");
const stopBtn=$("stopCamera");
const placeholder=$("cameraPlaceholder");

let mp=null;              // biblioteca MediaPipe (se carga al activar la cámara)
let handLandmarker=null;
let drawingUtils=null;
let stream=null;
let animationId=null;
let lastVideoTime=-1;
let lastAnalysis=0;
let lastActionTime=0;
let historialMuneca=[];   // posiciones recientes de la muñeca para los deslizamientos
let gestoActual=null;     // gesto fijo que se está manteniendo
let gestoDesde=0;         // desde cuándo se mantiene
let gestoUsado=null;      // último gesto fijo ejecutado (hay que soltarlo antes de repetir)
let mensajeHasta=0;       // mantiene visible el último gesto reconocido durante un momento

// Escribe el estado de la cámara sin tapar el aviso de un gesto recién ejecutado.
function estadoGestos(mensaje){
 if(performance.now()>=mensajeHasta) handStatus.textContent=mensaje;
}

// ---------- Funciones de geometría ----------

function distancia(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}

// Un dedo está extendido si su punta está más lejos de la muñeca que su articulación media.
// Así funciona aunque la mano esté algo girada.
function dedoExtendido(mano,punta,articulacion){
 return distancia(mano[punta],mano[0])>distancia(mano[articulacion],mano[0])*1.1;
}
function dedoDoblado(mano,punta,articulacion){
 return distancia(mano[punta],mano[0])<distancia(mano[articulacion],mano[0]);
}

// Centro de la palma: media de la muñeca y la base de los dedos (0, 5, 9, 13, 17).
function centroPalma(mano){
 const ids=[0,5,9,13,17];
 return {x:ids.reduce((s,i)=>s+mano[i].x,0)/ids.length,y:ids.reduce((s,i)=>s+mano[i].y,0)/ids.length};
}

// Rectángulo que contiene todos los puntos de una mano.
function cajaMano(mano){
 const xs=mano.map(p=>p.x),ys=mano.map(p=>p.y);
 return {x1:Math.min(...xs),x2:Math.max(...xs),y1:Math.min(...ys),y2:Math.max(...ys)};
}

// ---------- Reconocimiento de gestos de una mano ----------

function gestoUnaMano(mano){
 const indice=dedoExtendido(mano,8,6), corazon=dedoExtendido(mano,12,10),
       anular=dedoExtendido(mano,16,14), menique=dedoExtendido(mano,20,18);
 const cuatroDoblados=dedoDoblado(mano,8,6)&&dedoDoblado(mano,12,10)&&dedoDoblado(mano,16,14)&&dedoDoblado(mano,20,18);
 const tamano=distancia(mano[0],mano[9]); // tamaño de referencia de la mano

 // Pulgar arriba: punta del pulgar por encima de sus articulaciones y de los nudillos,
 // alejada de la mano, y los otros cuatro dedos doblados. (En la imagen, y menor = más arriba.)
 const pulgarArriba=cuatroDoblados&&
  mano[4].y<mano[3].y&&mano[3].y<mano[2].y&&
  mano[4].y<mano[5].y-tamano*0.3;
 if(pulgarArriba) return "Pulgar arriba";

 // Mano abierta: los cuatro dedos extendidos y el pulgar separado de la palma.
 const pulgarFuera=distancia(mano[4],mano[17])>distancia(mano[3],mano[17]);
 if(indice&&corazon&&anular&&menique&&pulgarFuera) return "Mano abierta";

 // Puño cerrado: cuatro dedos doblados y las puntas cerca del centro de la palma.
 const palma=centroPalma(mano);
 const puntasCerca=[8,12,16,20].every(i=>distancia(mano[i],palma)<tamano*0.9);
 if(cuatroDoblados&&puntasCerca) return "Puño cerrado";

 return null;
}

// ---------- Manos juntas / cruzadas (regla propia) ----------
// Criterio:
//  1) Se detectan dos manos.
//  2) El centro de las dos palmas está en la franja central de la imagen (entre el 25 % y el 75 % del ancho).
//  3) Los rectángulos de las dos manos se solapan, o la distancia entre los centros de las palmas
//     es menor que el tamaño de una mano. Así se detectan tanto manos juntas como cruzadas.
//  4) Igual que los demás gestos fijos, hay que mantenerlo 0,7 s (evita activaciones al pasar las manos).
function manosJuntas(manoA,manoB){
 const ca=centroPalma(manoA), cb=centroPalma(manoB);
 const enCentro=[ca,cb].every(c=>c.x>0.25&&c.x<0.75);
 const a=cajaMano(manoA), b=cajaMano(manoB);
 const solapan=a.x1<b.x2&&b.x1<a.x2&&a.y1<b.y2&&b.y1<a.y2;
 const tamano=Math.max(distancia(manoA[0],manoA[9]),distancia(manoB[0],manoB[9]));
 const cerca=distancia(ca,cb)<tamano*1.2;
 return enCentro&&(solapan||cerca);
}

// ---------- Deslizamientos ----------
// Guardamos la x de la muñeca en los últimos 700 ms. El vídeo se muestra en espejo,
// así que usamos 1 - x para trabajar con la izquierda y la derecha que ve el usuario.
function detectarDeslizamiento(mano,ahora){
 historialMuneca.push({t:ahora,x:1-mano[0].x});
 historialMuneca=historialMuneca.filter(p=>ahora-p.t<=SWIPE_VENTANA_MS);
 if(historialMuneca.length<3) return null;
 const desplazamiento=historialMuneca[historialMuneca.length-1].x-historialMuneca[0].x;
 if(desplazamiento<=-SWIPE_DISTANCIA) return "Deslizar derecha → izquierda";
 if(desplazamiento>=SWIPE_DISTANCIA) return "Deslizar izquierda → derecha";
 return null;
}

// Indica si la muñeca se está moviendo (para no confundir un deslizamiento con un gesto fijo).
function manoEnMovimiento(){
 if(historialMuneca.length<2) return false;
 const ultimos=historialMuneca.slice(-3);
 return Math.abs(ultimos[ultimos.length-1].x-ultimos[0].x)>0.04;
}

// ---------- Ejecutar un gesto con cooldown ----------

function ejecutarGesto(gesto,ahora){
 const accion=gestureActions[gesto];
 lastActionTime=ahora;
 handStatus.textContent=`✓ Gesto reconocido: ${gesto} → ${accion}`;
 mensajeHasta=ahora+COOLDOWN_MS;
 executeAction(accion,"Gesto");
}

// Gestos fijos: deben mantenerse MANTENER_MS y soltarse antes de volver a usarse.
function gestionarGestoFijo(gesto,ahora,mensajeSinGesto="Mano detectada. Realiza uno de los gestos de la guía."){
 if(gesto!==gestoActual){gestoActual=gesto;gestoDesde=ahora}
 if(gesto!==gestoUsado) gestoUsado=null; // al cambiar de gesto, se puede volver a usar el anterior
 if(!gesto){estadoGestos(mensajeSinGesto);return}

 if(gesto===gestoUsado){estadoGestos(`Gesto ya ejecutado: ${gesto}. Baja la mano para repetirlo.`);return}
 if(ahora-lastActionTime<COOLDOWN_MS){estadoGestos(`Gesto detectado: ${gesto} (espera un momento…)`);return}
 if(ahora-gestoDesde<MANTENER_MS){estadoGestos(`Gesto detectado: ${gesto} (mantenlo…)`);return}

 gestoUsado=gesto;
 ejecutarGesto(gesto,ahora);
}

// ---------- Analizar un fotograma ----------

function analizarResultado(resultado,ahora){
 const manos=resultado.landmarks||[];

 if(manos.length===0){
  estadoGestos("No se detecta ninguna mano. Colócala dentro del encuadre.");
  historialMuneca=[];gestoActual=null;gestoUsado=null;
  return;
 }

 if(manos.length===2){
  historialMuneca=[];
  gestionarGestoFijo(manosJuntas(manos[0],manos[1])?"Manos juntas / cruzadas":null,ahora,
   "Dos manos detectadas. Júntalas o crúzalas en el centro para detener los equipos.");
  return;
 }

 // Una mano: primero comprobamos si hay un deslizamiento
 const mano=manos[0];
 const swipe=detectarDeslizamiento(mano,ahora);
 if(swipe&&ahora-lastActionTime>=COOLDOWN_MS){
  historialMuneca=[];gestoActual=null;
  ejecutarGesto(swipe,ahora);
  return;
 }
 // Si la mano se mueve, no evaluamos gestos fijos
 if(manoEnMovimiento()){gestoActual=null;estadoGestos("Mano en movimiento…");return}
 gestionarGestoFijo(gestoUnaMano(mano),ahora);
}

function dibujarManos(resultado){
 ctx.clearRect(0,0,canvas.width,canvas.height);
 for(const mano of resultado.landmarks||[]){
  drawingUtils.drawConnectors(mano,mp.HandLandmarker.HAND_CONNECTIONS,{color:"#f2b51d",lineWidth:3});
  drawingUtils.drawLandmarks(mano,{color:"#ffffff",lineWidth:1,radius:3});
 }
}

// Bucle de análisis: solo procesa fotogramas nuevos y como máximo ~15 por segundo.
function bucleDeteccion(){
 const ahora=performance.now();
 if(video.readyState>=2&&video.currentTime!==lastVideoTime&&ahora-lastAnalysis>=ANALISIS_MS){
  lastVideoTime=video.currentTime;
  lastAnalysis=ahora;
  const resultado=handLandmarker.detectForVideo(video,ahora);
  dibujarManos(resultado);
  analizarResultado(resultado,ahora);
 }
 animationId=requestAnimationFrame(bucleDeteccion);
}


// =====================================================================
// C · CÁMARA Y PRIVACIDAD
// =====================================================================

// Carga MediaPipe y el modelo solo la primera vez que se activa la cámara.
async function cargarModelo(){
 if(handLandmarker) return;
 handStatus.textContent="Cargando el modelo de detección de manos…";
 mp=await import(MP_URL);   // import dinámico: no hace falta cambiar el <script> del HTML
 const vision=await mp.FilesetResolver.forVisionTasks(`${MP_URL}/wasm`);
 handLandmarker=await mp.HandLandmarker.createFromOptions(vision,{
  baseOptions:{modelAssetPath:MODEL_URL},
  runningMode:"VIDEO",
  numHands:2
 });
 drawingUtils=new mp.DrawingUtils(ctx);
}

async function startCamera(){
 if(stream) return;
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
  handStatus.textContent="La cámara no está disponible. Abre la web desde localhost (Live Server) o HTTPS y usa un navegador compatible.";
  stateCamera.textContent="Cámara: no disponible";
  notify("Cámara no disponible. Usa los botones de prueba.");
  return;
 }
 startBtn.disabled=true;
 try{
  await cargarModelo();
  handStatus.textContent="Solicitando permiso de cámara…";
  // Resolución reducida: suficiente para detectar manos y más fluida
  stream=await navigator.mediaDevices.getUserMedia({video:{width:640,height:480,facingMode:"user"},audio:false});
  video.srcObject=stream;
  await video.play();
  canvas.width=video.videoWidth;
  canvas.height=video.videoHeight;
  canvas.style.objectFit="cover"; // que los puntos coincidan con el vídeo recortado
  placeholder.hidden=true;
  video.hidden=false;
  canvas.hidden=false;
  stopBtn.disabled=false;
  handStatus.textContent="Cámara activa. Muestra tu mano.";
  stateCamera.textContent="Cámara: activa (el vídeo se analiza en este navegador y no se guarda)";
  lastVideoTime=-1;
  bucleDeteccion();
 }catch(error){
  console.error(error);
  let mensaje="No se pudo activar el control por gestos. Usa los botones de prueba.";
  if(error.name==="NotAllowedError") mensaje="Permiso de cámara denegado. Puedes seguir usando los botones de prueba.";
  else if(error.name==="NotFoundError") mensaje="No se ha encontrado ninguna cámara. Usa los botones de prueba.";
  else if(error.name==="NotReadableError") mensaje="La cámara está siendo usada por otra aplicación.";
  else if(!handLandmarker) mensaje="No se pudo cargar MediaPipe. Revisa la conexión a Internet.";
  handStatus.textContent=mensaje;
  stateCamera.textContent="Cámara: apagada";
  notify(mensaje);
  stopCamera(false);
 }
 startBtn.disabled=!!stream;
}

// Detiene el análisis y libera la cámara por completo.
function stopCamera(avisar=true){
 if(animationId) cancelAnimationFrame(animationId);
 animationId=null;
 const estabaActiva=!!stream;
 if(stream) stream.getTracks().forEach(track=>track.stop());
 stream=null;
 video.srcObject=null;
 video.hidden=true;
 canvas.hidden=true;
 placeholder.hidden=false;
 ctx.clearRect(0,0,canvas.width,canvas.height);
 historialMuneca=[];gestoActual=null;gestoUsado=null;mensajeHasta=0;
 startBtn.disabled=false;
 stopBtn.disabled=true;
 if(estabaActiva&&avisar){
  handStatus.textContent="Cámara detenida. Se ha liberado el dispositivo.";
  stateCamera.textContent="Cámara: apagada";
 }
}

startBtn.addEventListener("click",startCamera);
stopBtn.addEventListener("click",()=>stopCamera());

// Si el usuario sale de la página u oculta la pestaña, se apagan los sensores.
document.addEventListener("visibilitychange",()=>{if(document.hidden){stopCamera();stopVoice()}});
window.addEventListener("pagehide",()=>{stopCamera(false);stopVoice()});

renderTasks();
