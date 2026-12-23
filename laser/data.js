// Datos del juego: todo lo que se puede balancear está acá.
const HP_MAX = 500;
const CLASES = { pistola:'Pistola', subfusil:'Subfusil', rifle:'Rifle', tirador:'Tirador', escopeta:'Escopeta', pesada:'Pesada' };
// d daño, r disparos/min, m cargador, rl recarga (s), a tiempo de apuntado (s), k retroceso, s dispersión (grados), p precio
const ARMAS = [
  {id:'chispa',col:'#f3e6d3',n:'Chispa',c:'pistola',d:25,r:300,m:16,rl:1.7,a:.15,k:.5,s:1.2,p:0},
  {id:'tizon',col:'#3a3230',n:'Tizón',c:'pistola',d:44,r:172,m:8,rl:1.8,a:.17,k:.9,s:1.1,p:0},
  {id:'centella',col:'#c9281c',n:'Centella',c:'pistola',d:56,r:146,m:6,rl:2.1,a:.19,k:1.2,s:1,p:1150},
  {id:'fosforo',col:'#e0a21b',n:'Fósforo',c:'pistola',d:60,r:128,m:7,rl:1.9,a:.19,k:1.3,s:1,p:1250},
  {id:'mecha',col:'#1b7f9e',n:'Mecha',c:'pistola',d:9,r:860,m:30,rl:1.8,a:.16,k:.35,s:2,p:200,auto:1},
  {id:'brasa',col:'#c9281c',n:'Brasa',c:'subfusil',d:11,r:700,m:30,rl:1.9,a:.2,k:.3,s:1.7,p:170,auto:1},
  {id:'grillete',col:'#4d5a3c',n:'Grillete',c:'subfusil',d:10,r:760,m:40,rl:2.2,a:.21,k:.3,s:1.8,p:600,auto:1},
  {id:'zumbido',col:'#ead9c0',n:'Zumbido',c:'subfusil',d:9,r:900,m:32,rl:1.8,a:.18,k:.3,s:1.9,p:900,auto:1},
  {id:'candela',col:'#c8713a',n:'Candela',c:'subfusil',d:12,r:630,m:28,rl:1.8,a:.2,k:.3,s:1.5,p:400,auto:1},
  {id:'faro',col:'#4a5257',n:'Faro',c:'rifle',d:13,r:590,m:30,rl:2.1,a:.25,k:.35,s:1.3,p:90,auto:1},
  {id:'cometa',col:'#ece2d2',n:'Cometa',c:'rifle',d:14,r:550,m:30,rl:2,a:.24,k:.3,s:1.1,p:1650,auto:1},
  {id:'rafaga',col:'#1b7f9e',n:'Ráfaga',c:'rifle',d:19,r:150,m:21,rl:2,a:.24,k:.35,s:1,p:110,burst:3},
  {id:'yunque',col:'#3c3a38',n:'Yunque',c:'rifle',d:17,r:455,m:24,rl:2.2,a:.27,k:.45,s:1.3,p:550,auto:1},
  {id:'meridiano',col:'#d9d2c4',n:'Meridiano',c:'rifle',d:15,r:525,m:27,rl:2.1,a:.25,k:.35,s:1.2,p:650,auto:1},
  {id:'basalto',col:'#5a4a3a',n:'Basalto',c:'rifle',d:21,r:370,m:20,rl:2.3,a:.28,k:.55,s:1.2,p:680,auto:1},
  {id:'eclipse',col:'#1d1a1c',n:'Eclipse',c:'rifle',d:18,r:450,m:23,rl:2,a:.23,k:.35,s:1,p:null,auto:1,nota:'Nivel 50 del pase'},
  {id:'aguja',col:'#5b6b45',n:'Aguja',c:'tirador',d:52,r:150,m:8,rl:2.3,a:.32,k:1.1,s:2.2,p:1400,zoom:2.6},
  {id:'cenit',col:'#e8e4dc',n:'Cenit',c:'tirador',d:94,r:78,m:4,rl:2.7,a:.4,k:2,s:3.2,p:3300,zoom:4},
  {id:'trueno',col:'#34302f',n:'Trueno',c:'escopeta',d:78,r:98,m:4,rl:2.4,a:.24,k:1.8,s:3.4,p:1050,pel:8},
  {id:'ventarron',col:'#c9281c',n:'Ventarrón',c:'escopeta',d:56,r:143,m:5,rl:2.4,a:.23,k:1.4,s:3.6,p:250,pel:8},
  {id:'portazo',col:'#6a5648',n:'Portazo',c:'escopeta',d:95,r:168,m:2,rl:2.1,a:.2,k:2.2,s:4,p:800,pel:10},
  {id:'locomotora',col:'#d99a1c',n:'Locomotora',c:'pesada',d:9,r:900,m:60,rl:3.4,a:.42,k:.25,s:1.9,p:1600,auto:1},
  {id:'volcan',col:'#4d5a3c',n:'Volcán',c:'pesada',d:188,r:60,m:1,rl:2.7,a:.41,k:2.6,s:1,p:1900,blast:9},
];
const ARMA = Object.fromEntries(ARMAS.map(a=>[a.id,a]));

// Taller: 9 ranuras. Los efectos son multiplicadores; "zoom" reemplaza la mira.
const RANURAS = [
  {id:'mira',n:'Mira',op:[{n:'Punto rojo',p:15,e:{a:.92,s:.95}},{n:'Panorámica',p:35,e:{a:.85}},{n:'Aumento 3×',p:70,e:{zoom:3,a:1.1}},{n:'Aumento 6×',p:120,e:{zoom:6,a:1.25}}]},
  {id:'boca',n:'Boca',op:[{n:'Freno',p:30,e:{k:.8}},{n:'Compensador',p:60,e:{k:.68,a:1.05}},{n:'Silenciador',p:80,e:{k:.85,sil:1}}]},
  {id:'canon',n:'Cañón',op:[{n:'Corto',p:30,e:{a:.85,k:1.1}},{n:'Largo',p:75,e:{d:1.06,a:1.08}},{n:'Competición',p:120,e:{d:1.09,s:.9,a:1.12}}]},
  {id:'guarda',n:'Guardamanos',op:[{n:'Fino',p:25,e:{a:.92}},{n:'Madera',p:40,e:{k:.88}},{n:'Riel',p:55,e:{s:.88}}]},
  {id:'empu',n:'Empuñadura',op:[{n:'Corta',p:25,e:{a:.92}},{n:'Vertical',p:45,e:{k:.82}},{n:'Angular',p:60,e:{a:.88,k:.95}}]},
  {id:'tact',n:'Táctico',op:[{n:'Láser',p:50,e:{s:.75}},{n:'Linterna',p:35,e:{s:.9}},{n:'Combo',p:95,e:{s:.68}}]},
  {id:'carg',n:'Cargador',op:[{n:'Rápido',p:40,e:{rl:.8}},{n:'Exprés',p:80,e:{rl:.68,m:.9}},{n:'Extendido',p:100,e:{m:1.35,rl:1.1}}]},
  {id:'culata',n:'Culata',op:[{n:'Esqueleto',p:35,e:{a:.86,k:1.08}},{n:'Plegable',p:50,e:{a:.9}},{n:'Precisión',p:90,e:{k:.72,s:.85,a:1.1}}]},
  {id:'gat',n:'Gatillo',op:[{n:'Pesado',p:30,e:{s:.85}},{n:'Afinado',p:60,e:{r:1.04}},{n:'Carrera',p:120,e:{r:1.09,k:1.1}}]},
];
const PINTURAS = [
  {id:'fab',n:'De fábrica',v:null,p:0},{id:'crema',n:'Crema',v:'#fff1df',p:60},{id:'tinta',n:'Tinta',v:'#34302f',p:80},{id:'roja',n:'Roja',v:'#c9281c',p:120},{id:'mostaza',n:'Mostaza',v:'#f2b61b',p:150},
  {id:'mar',n:'Mar',v:'#1787a8',p:150},{id:'yerba',n:'Yerba',v:'#5d8f3a',p:220},{id:'cobre',n:'Cobre',v:'#c8713a',p:350},{id:'hielo',n:'Hielo',v:'#bfeaf5',p:null,nota:'Pase o botín'}];
const TRAZAS = [
  {id:'cian',n:'Cian',v:'#39e4ff',p:0},{id:'fuego',n:'Fuego',v:'#ff6a2b',p:120},{id:'lima',n:'Lima',v:'#b8ff3b',p:120},
  {id:'rosa',n:'Rosa',v:'#ff5fa8',p:200},{id:'oro',n:'Oro',v:'#ffd23f',p:null,nota:'Pase o botín'}];

const EQUIPO = [
  {id:'granada',n:'Granada',t:'Explota donde apuntás y daña a todos los que estén cerca.',p:[200,500]},
  {id:'flash',n:'Cegadora',t:'Deja la pantalla en blanco a quien apuntás. De cerca, a vos también un poco.',p:[200,500]},
  {id:'humo',n:'Humo',t:'Cinco segundos en los que nadie te puede dar, y vos tampoco a ellos.',p:[200,500]},
  {id:'frio',n:'Refrigerante',t:'Recarga instantánea y tres segundos sin retroceso.',p:[200,500]},
];

const DRONES = {
  explorador:{n:'Explorador',hp:40,sz:.2,v:1.3,cd:3.2,d:14,coin:2,col:'#ead9c0'},
  asalto:{n:'Asalto',hp:75,sz:.26,v:.7,cd:2.3,d:18,coin:3,col:'#f2b61b'},
  embestidor:{n:'Embestidor',hp:60,sz:.25,v:1,cd:4,d:42,coin:4,col:'#ff7a45',atk:'dive'},
  baluarte:{n:'Baluarte',hp:150,sz:.36,v:.4,cd:3,d:26,coin:6,col:'#7d8f98',blind:1},
  cazador:{n:'Cazador',hp:90,sz:.25,v:.9,cd:4.2,d:45,coin:6,col:'#2b2322',atk:'snipe'},
};
const JEFES = [
  {id:'guardian',n:'Guardián',hp:620,sz:.62,v:.4,cd:2.2,d:28,col:'#1787a8',shield:1,t:'Levanta un escudo cada pocos segundos. Esperá a que baje.'},
  {id:'metralla',n:'Metralla',hp:560,sz:.55,v:.6,cd:2.6,d:15,col:'#f2b61b',atk:'volley',t:'Dispara de a cinco. Podés bajar los proyectiles.'},
  {id:'bombardero',n:'Bombardero',hp:600,sz:.64,v:.35,cd:3,d:80,col:'#5d8f3a',atk:'bomb',t:'Suelta bombas lentas. Explotalas antes de que lleguen.'},
  {id:'cerbero',n:'Cerbero',hp:720,sz:.66,v:.45,cd:2.1,d:22,col:'#2b2322',split:1,t:'Cada tercio de vida que pierde, suelta exploradores.'},
  {id:'gemelos',n:'Gemelos',hp:340,sz:.42,v:.8,cd:2.2,d:20,col:'#ff5fa8',twin:1,t:'Son dos. Si cae uno, el otro se enfurece.'},
  {id:'sombra',n:'Sombra',hp:500,sz:.5,v:.9,cd:2.4,d:26,col:'#4b4260',cloak:1,t:'Se vuelve casi invisible. Seguile el ojo.'},
  {id:'acaparador',n:'Acaparador',hp:640,sz:.6,v:1.2,cd:3.4,d:18,col:'#ffd23f',coins:1,t:'Corre mucho y suelta monedas con cada golpe.'},
  {id:'rapaz',n:'Rapaz',hp:520,sz:.5,v:1.1,cd:3,d:60,col:'#c8713a',atk:'dive',t:'Se te tira encima. Frenalo a tiros.'},
  {id:'vigia',n:'Vigía',hp:480,sz:.42,v:.3,cd:3.2,d:70,col:'#bfeaf5',atk:'snipe',far:1,t:'Tira de lejos. Pegale mientras carga y pierde el tiro.'},
  {id:'sable',n:'Sable',hp:560,sz:.52,v:1,cd:2,d:26,col:'#d9281c',atk:'slash',t:'Lanza cortes dobles, muy rápidos.'},
  {id:'bumeran',n:'Bumerán',hp:560,sz:.54,v:.6,cd:2.8,d:24,col:'#b8ff3b',atk:'boom',t:'Sus discos vuelven. Rompelos o te dan dos veces.'},
];
const OLAS_JEFE = [5,9,14,18,23,27,32,36,41,45,50];
const NUCLEOS = [
  {id:'parche',n:'Parche',t:()=>'+150 de vida máxima y te cura entero.'},
  {id:'pulso',n:'Pulso',max:3,t:l=>`Cada ${[6,4,3][l]} aciertos, aturde al drone.`},
  {id:'ojo',n:'Ojo',max:3,t:l=>`Darle en el ojo hace ×${3+l} de daño.`},
  {id:'aliado',n:'Aliado',max:3,t:l=>l?'Tu drone aliado pega más.':'Un drone pelea de tu lado.'},
  {id:'perfora',n:'Perfora',max:1,t:()=>'Tus tiros atraviesan y siguen de largo.'},
  {id:'esquirla',n:'Esquirla',max:3,t:l=>`Cada drone que cae hace ${40+30*l} de daño alrededor.`},
  {id:'botin',n:'Botín',t:()=>'Te llevás una caja de suministros.'},
];
const RANGOS = [{v:0,n:'Recluta'},{v:5,n:'Rastreador'},{v:15,n:'Centinela'},{v:30,n:'Leyenda'}];
const XP_NIVEL = 500;
// 50 niveles, un solo carril y gratis
const PASE = Array.from({length:50},(_,i)=>{const l=i+1;
  if(l===50)return{t:'arma',id:'eclipse',n:'Rifle Eclipse'};
  if(l===10)return{t:'pint',id:'cobre',n:'Pintura Cobre'};
  if(l===20)return{t:'traza',id:'rosa',n:'Trazador Rosa'};
  if(l===30)return{t:'pint',id:'hielo',n:'Pintura Hielo'};
  if(l===40)return{t:'traza',id:'oro',n:'Trazador Oro'};
  if(l%5===0)return{t:'caja',n:'Caja de suministros'};
  return{t:'mon',v:30+l*3,n:`${30+l*3} monedas`};});
const CAJA = [{n:'Común',p:60},{n:'Rara',p:27},{n:'Épica',p:10},{n:'Legendaria',p:3}];
