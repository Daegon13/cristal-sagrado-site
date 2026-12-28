import approved from "../data/approved-copy.public.json" with { type: "json" };
const originals = new Map(Object.values(approved.services).map(x => [x.slug, x.copy]));
const topics = new Map([
  [
    "el-lazo-carmesi",
    "reencontrar la pasión en la rutina de pareja"
  ],
  [
    "el-espejo-de-lilith",
    "explorar lo que deseás y los límites que querés cuidar"
  ],
  [
    "el-corazon-de-canela",
    "dar lugar a la ternura después de una discusión"
  ],
  [
    "el-nudo-ardiente",
    "pensar qué compromiso querés construir en pareja"
  ],
  [
    "el-encendido-del-vino",
    "celebrar la intimidad compartida con tu pareja"
  ],
  [
    "la-rosa-de-medianoche",
    "expresar el cariño que te cuesta poner en palabras"
  ],
  [
    "el-perfume-de-venus",
    "reconectar con tu atractivo y tu seguridad personal"
  ],
  [
    "el-doble-corazon-encendido",
    "reflexionar sobre el equilibrio entre dar y recibir"
  ],
  [
    "la-llama-gemela",
    "entender qué buscás en una conexión intensa"
  ],
  [
    "el-beso-encantado",
    "abrir una conversación sobre el afecto físico"
  ],
  [
    "amarre-de-amor-total-alma-y-cuerpo",
    "explorar el compromiso y la cercanía en una relación"
  ],
  [
    "amarre-sexual",
    "conversar sobre el deseo mutuo y el consentimiento"
  ],
  [
    "amarre-mental-y-dominio-sexual",
    null
  ],
  [
    "amarre-de-sumision",
    null
  ],
  [
    "dominio-total-mental-y-emocional",
    null
  ],
  [
    "endulzamiento-fuerte",
    "recuperar la calidez en tu manera de comunicarte"
  ],
  [
    "ritual-de-amor-con-lilith",
    "explorar tu autonomía afectiva desde la figura de Lilith"
  ],
  [
    "ritual-de-amor-y-seduccion-con-afrodita",
    "cultivar el amor propio desde la tradición de Afrodita"
  ],
  [
    "invocacion-de-energia-solar",
    "empezar el día con una intención de renovación"
  ],
  [
    "circulo-de-sanacion",
    "encontrar un momento de recogimiento en una etapa difícil"
  ],
  [
    "bano-de-luz-protectora",
    "marcar un cierre después de una jornada agotadora"
  ],
  [
    "proteccion-del-sueno",
    "preparar un momento de calma antes de dormir, sin tratar el insomnio"
  ],
  [
    "ritual-de-alegria-y-optimismo",
    "reconocer pequeñas alegrías de la vida cotidiana"
  ],
  [
    "ritual-de-armonia-familiar",
    "pensar cómo abordar una conversación familiar pendiente"
  ],
  [
    "ritual-de-paz-interior",
    "hacer una pausa en medio de las exigencias del día"
  ],
  [
    "ritual-de-gratitud",
    "agradecer el apoyo recibido y reconocer lo que valorás"
  ],
  [
    "ritual-de-purificacion-de-pensamientos-y-sanacion-interna",
    "poner en palabras una preocupación recurrente"
  ],
  [
    "bano-de-despojo-con-hierbas",
    "marcar una transición personal desde la tradición de los baños de hierbas"
  ],
  [
    "amuleto-de-la-suerte",
    "elegir una intención personal asociada a un amuleto"
  ],
  [
    "proteccion-del-hogar",
    "dedicar un momento al cuidado espiritual de tu hogar"
  ],
  [
    "ritual-de-luz-para-mascotas",
    "acompañar el vínculo con tu mascota sin sustituir la atención veterinaria"
  ],
  [
    "invocacion-a-los-angeles-guardianes",
    "buscar consuelo en la tradición de los ángeles guardianes"
  ],
  [
    "ritual-del-perdon",
    "trabajar el perdón a tu ritmo, sin obligación de retomar contacto"
  ],
  [
    "trabajo-de-union-espiritual",
    "celebrar un vínculo que ambas personas desean cuidar"
  ],
  [
    "trabajo-de-prosperidad",
    "ordenar tus prioridades en relación con el dinero"
  ],
  [
    "ritual-de-apertura-de-caminos",
    "identificar un próximo paso en una etapa de cambio"
  ],
  [
    "encendido-de-velas-blancas",
    "dedicar una intención de gratitud o recuerdo a una persona querida"
  ],
  [
    "ritual-de-claridad-mental",
    "ordenar las preguntas que te surgen ante una decisión"
  ],
  [
    "abrecaminos-verde",
    "retomar un proyecto de estudio o trabajo que quedó pendiente"
  ],
  [
    "armonizacion-de-pareja",
    "reflexionar sobre los acuerdos cotidianos de pareja"
  ],
  [
    "ataduras-y-vinculos",
    null
  ],
  [
    "cierre-de-ciclo-amoroso",
    "despedirte de una etapa sentimental y volver a tus proyectos"
  ],
  [
    "cierre-total-de-caminos",
    null
  ],
  [
    "encuentro-reencuentro",
    "prepararte para un encuentro que ambas personas desean"
  ],
  [
    "firma-cierre-de-acuerdos",
    "aclarar tus prioridades antes de negociar un acuerdo"
  ],
  [
    "iman-de-clientes-emprendimientos",
    "pensar cómo querés presentar tu emprendimiento a nuevos clientes"
  ],
  [
    "limpieza-energetica-personal",
    "cerrar una etapa de sobrecarga y recuperar tu espacio personal"
  ],
  [
    "maldiciones-o-maleficios",
    null
  ],
  [
    "proteccion-de-negocio",
    "revisar qué querés cuidar en tu actividad comercial"
  ],
  [
    "proteccion-del-aura-sellado",
    "reconocer tus límites frente a las demandas de los demás"
  ],
  [
    "separacion-de-parejas",
    null
  ],
  [
    "trabajos-de-enfermedad-desgaste",
    null
  ]
]);
const draft = /lucía (debe|pueda|decida|aclare)|descripción (original|actual)|texto (actual|original)|versión propuesta|antes de publicar|revisión editorial|pendiente de revisión/i;

export function publication(service) {
  const topic = topics.get(service.slug);
  const paused = topic === null || /enfermedad|maleficio|sumisi[oó]n|dominio sexual/i.test(service.name);
  const fields = ['descriptionShort','descriptionLong','benefits','intent','idealFor','notFor','seo','tags','ctaText'];
  const flagged = fields.some(key => draft.test(JSON.stringify(service[key])));
  const previous = originals.get(service.slug);
  const staleShort = previous && previous.descriptionShort === service.descriptionShort;
  const staleLong = previous && previous.descriptionLong === service.descriptionLong;
  if (!paused && !flagged && !staleShort && !staleLong) return service;
  if (!paused && !topic) throw Error('Revisar texto interno antes de publicar: '+service.slug);
  const descriptionShort = paused ? 'Servicio en pausa. No se aceptan pedidos ni pagos.' : 'Ritual personalizado para '+topic+'.';
  const limit = {
    roja: 'Las decisiones, el deseo y el consentimiento de otra persona le pertenecen únicamente a ella.',
    verde: 'La práctica no asegura ventas, acuerdos ni cambios económicos o afectivos.',
    blanca: 'Este espacio espiritual no sustituye atención médica ni psicológica.'
  }[service.category] || 'No se ofrecen resultados sobre terceros.';
  const descriptionLong = paused
    ? 'Esta ficha se conserva como referencia. No realizo acciones para causar daño, forzar el consentimiento ni controlar las decisiones de otra persona.'
    : 'En la consulta definimos qué querés trabajar y cómo llevar esa intención al ritual a distancia. Antes de pagar, acordamos por escrito los materiales, las fechas y qué vas a recibir al finalizar. '+limit;
  const keep = (text, stale) => !paused && !stale && text && !draft.test(text) && !/Lucía|revisión|debe aclararse|esta propuesta conserva/i.test(text);
  const short = keep(service.descriptionShort, staleShort) ? service.descriptionShort : descriptionShort;
  const long = keep(service.descriptionLong, staleLong) ? service.descriptionLong : descriptionLong;
  return { ...service, paused, descriptionShort: short, descriptionLong: long, intent: [], idealFor: [], benefits: [], notFor: [], tags: [], ctaText: '', seo: { title: service.name+' | Cristal Sagrado', description: short } };
}
