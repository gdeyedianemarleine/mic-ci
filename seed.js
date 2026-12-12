export const categories = ['Solidarité', 'Éducation', 'Théologie', 'Santé', 'Finances'];
export const schoolTypes = ['Primaire','Collège','Université','Théologie'];
export const fields = {
  pages:[['title','Titre'],['slug','Adresse (slug)'],['eyebrow','Surtitre'],['intro','Introduction','area'],['body','Texte de la page','area'],['status','Visibilité','status'],['navigation','Menu principal','boolean'],['order','Position dans le menu','order'],['metaTitle','Titre pour les moteurs de recherche'],['metaDescription','Description pour les moteurs de recherche']],
  actions:[['title','Titre'],['slug','Adresse (slug)'],['category','Domaine','category'],['intro','Résumé','area'],['body','Contenu','area'],['cover','Image principale','image'],['status','Visibilité','status'],['featured','À la une','boolean']],
  churches:[['title','Nom de l’église'],['slug','Adresse (slug)'],['city','Ville'],['region','Région'],['cover','Photo principale','image'],['images','Photos de l’église','images'],['mapUrl','Lien Google Maps','url'],['address','Adresse physique'],['latitude','Latitude GPS'],['longitude','Longitude GPS'],['phone','Téléphone'],['email','E-mail','email'],['website','Site ou lien de contact','url'],['body','Description et horaires','area'],['status','Visibilité','status']],
  schools:[['title','Nom de l’établissement'],['slug','Adresse (slug)'],['type','Type','school'],['city','Ville'],['address','Adresse'],['mapUrl','Lien Google Maps','url'],['cover','Photo de l’établissement','image'],['images','Photos de l’établissement','images'],['phone','Téléphone'],['email','E-mail','email'],['website','Site web','url'],['body','Présentation','area'],['status','Visibilité','status']],
  galleries:[['title','Titre de l’album'],['place','Église ou établissement associé','place'],['slug','Adresse (slug)'],['category','Domaine','category'],['intro','Description','area'],['cover','Image de couverture','image'],['images','Photos de l’album','images'],['video','Vidéo (lien HTTPS direct MP4 ou WebM)','url'],['status','Visibilité','status']],
  posts:[['title','Sujet'],['body','Message','area']]
};
export const labels = {pages:'Pages',actions:'Actions',churches:'Églises',schools:'Établissements',galleries:'Galeries',posts:'Publications'};
export const fixedPages = ['accueil','mission','eglises','actions','galerie','contact','etablissements'];
const p = (slug,title,eyebrow,intro,body='',navigation=false) => ({slug,title,eyebrow,intro,body,navigation,status:'published'});
const a = (slug,title,category,intro,body,cover='',featured=false) => ({slug,title,category,intro,body,cover,featured,status:'published'});
export const defaultSettings = {
  heroPhoto:'',
  missionHeading:"Notre mission et nos engagements",
  pillarChurch:"Rassembler les églises",
  pillarChurchText:"Un réseau de communautés à travers la Côte d’Ivoire.",
  pillarEducation:"Former et transmettre",
  pillarEducationText:"Du primaire à l’université, avec une école de théologie.",
  pillarHelp:"Servir les communautés",
  pillarHelpText:"Des actions de solidarité, de santé et d’accompagnement.",
  schoolHeading:"Éducation et formation théologique",
  galleryHeading:"La mission en images",
  contactHeading:"Écrivez-nous",

  presidentName:'',presidentTitle:'',presidentPhoto:'',presidentText:'',faculty:'',faith:'',leaders:'',motto:'',
  name:'Mission Ivoiro-Coréenne', shortName:'MIC-CI', country:'Côte d’Ivoire',
  heroTitle:'Une foi qui rassemble.', heroAccent:'Une mission qui transforme.',
  heroText:'Au service de Dieu et des communautés, la Mission Ivoiro-Coréenne unit ses églises et agit pour l’éducation, la solidarité et le rayonnement de l’Évangile en Côte d’Ivoire.',
  primaryCta:'Découvrir la mission', secondaryCta:'Trouver une église',
  statsTitle:'Notre mission en quelques chiffres', churchCount:'29+', churchLabel:'Églises en Côte d’Ivoire',
  schoolCount:'3', schoolLabel:'Niveaux d’enseignement', theologyCount:'1', theologyLabel:'École de théologie',
  domainCount:'5', domainLabel:'Domaines d’action',
  featuredLabel:'NOS ACTIONS', featuredTitle:'La foi en action',
  featuredText:'Découvrez comment notre mission accompagne les communautés et contribue à leur développement.',
  networkLabel:'NOTRE RÉSEAU', networkTitle:'Une mission, des églises partout en Côte d’Ivoire.',
  networkText:'Retrouvez les communautés de la mission et leurs informations de contact dans l’annuaire.',
  email:'', phone:'', address:'', facebook:'', youtube:'',
  footerText:'Servir Dieu et les communautés à travers la foi, l’éducation et la solidarité en Côte d’Ivoire.'
};
export const seed = {
  pages:[
    p('accueil','Accueil','MISSION IVOIRO-CORÉENNE DE CÔTE D’IVOIRE',''),
    p('mission','La mission','QUI SOMMES-NOUS ?','La Mission Ivoiro-Coréenne de Côte d’Ivoire rassemble plus de vingt-neuf églises et s’engage au service des communautés.','Notre mission conjugue vie d’Église, enseignement et solidarité. Elle accompagne la formation chrétienne à travers une école de théologie et intervient dans l’éducation, la santé et l’accompagnement des communautés.\n\nLa mission dispose d’établissements privés de niveau primaire, secondaire et universitaire.',true),
    p('eglises','Nos églises','NOTRE RÉSEAU','Retrouvez les communautés de la mission à travers la Côte d’Ivoire.','',true),
    p('actions','Nos actions','NOS DOMAINES D’ACTION','Découvrez les engagements de la mission dans la solidarité, l’éducation, la théologie, la santé et les finances.','',true),
    p('galerie','Galerie','LA MISSION EN IMAGES','Découvrez les domaines d’intervention de la mission en images.','',true),
    p('contact','Nous contacter','CONTACT','Une question sur la mission ou ses activités ? Adressez-nous votre message.','',false),
    p('etablissements','Nos établissements','ÉDUCATION ET FORMATION','La mission intervient dans l’enseignement primaire, secondaire et universitaire, ainsi que dans la formation théologique.')
  ],
  actions:[
    a('solidarite','Actions socio-humanitaires','Solidarité','Accompagner les familles et soutenir les personnes les plus vulnérables.','La solidarité fait partie des engagements de la mission auprès des communautés.','/assets/solidarite.webp',true),
    a('education','Éducation pour tous','Éducation','Former les générations de demain, de l’école primaire à l’université.','La mission dispose d’écoles primaires, de collèges privés et d’établissements universitaires. L’annuaire des établissements accueille leurs coordonnées une fois celles-ci validées.','/assets/education.webp',true),
    a('theologie','Formation théologique','Théologie','Préparer des serviteurs engagés à travers l’enseignement biblique.','La Mission Ivoiro-Coréenne a une école de théologie en Côte d’Ivoire.','/assets/theologie.webp',true),
    a('sante','Santé communautaire','Santé','Présenter les initiatives de la mission dans le domaine de la santé.','Les initiatives et informations de santé seront publiées sur cette page.','/assets/sante.webp'),
    a('finances','Initiatives financières','Finances','Présenter les activités et informations financières de la mission.','Les informations financières destinées au public seront publiées sur cette page.','/assets/finances.webp')
  ],
  churches:[],
  schools:[],
  galleries:[
    {title:'Solidarité et engagement',slug:'solidarite',category:'Solidarité',intro:'Image d’illustration pour présenter le domaine de la solidarité.',cover:'/assets/solidarite.webp',images:['/assets/solidarite.webp'],status:'published'},
    {title:'Éducation et apprentissage',slug:'education',category:'Éducation',intro:'Image d’illustration pour présenter le domaine de l’éducation.',cover:'/assets/education.webp',images:['/assets/education.webp'],status:'published'},
    {title:'Théologie et formation',slug:'theologie',category:'Théologie',intro:'Image d’illustration pour présenter la formation théologique.',cover:'/assets/theologie.webp',images:['/assets/theologie.webp'],status:'published'},
    {title:'Santé et prévention',slug:'sante',category:'Santé',intro:'Image d’illustration pour présenter le domaine de la santé communautaire.',cover:'/assets/sante.webp',images:['/assets/sante.webp'],status:'published'},
    {title:'Finances et accompagnement',slug:'finances',category:'Finances',intro:'Image d’illustration pour présenter le domaine des finances.',cover:'/assets/finances.webp',images:['/assets/finances.webp'],status:'published'}
  ],
  posts:[]
};
