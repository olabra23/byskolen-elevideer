import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, signInAnonymously } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getFirestore, collection, addDoc, onSnapshot, query, where, serverTimestamp, doc, setDoc, getDoc } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

// Lim inn Firebase-konfigurasjonen din her. Se README.md for hvor du finner den.
const firebaseConfig = {
  apiKey: 'AIzaSyBunraBu8xwGzyme7B04C9Q1_ENzdnRTGI',
  authDomain: 'byskolen-elevloft.firebaseapp.com',
  projectId: 'byskolen-elevloft',
  appId: '1:174194651633:web:59719ecbd55e51bff49450'
};

const grid = document.querySelector('#ideas-grid');
const emptyState = document.querySelector('#empty-state');
const loadNote = document.querySelector('#load-note');
const countLabel = document.querySelector('#idea-count');
const form = document.querySelector('#idea-form');
const formMessage = document.querySelector('#form-message');
const submitButton = document.querySelector('#submit-button');
const sortSelect = document.querySelector('#sort-select');
let allIdeas = [];
let activeTopic = 'Alle';
let db;
let auth;
let currentUser;

const demoIdeas = [
  { id:'demo-1', title:'Flere sitteplasser ute', description:'Det hadde vært fint med noen benker eller bord ute, så vi kan spise og være sammen i friminuttene når været er bra.', category:'Skolemiljø', upVotes:18, downVotes:2, createdAt:Date.now()-86400000*2 },
  { id:'demo-2', title:'Et roligere rom i storefri', description:'Et rom med litt mindre lyd der man kan lese, tegne eller bare slappe av i storefri.', category:'Skolemiljø', upVotes:12, downVotes:1, createdAt:Date.now()-86400000*4 },
  { id:'demo-3', title:'Flere vegetarvalg i kantina', description:'Et fast vegetaralternativ hver dag hadde gjort det enklere å velge noe godt til lunsj.', category:'Mat og pause', upVotes:9, downVotes:3, createdAt:Date.now()-86400000 },
  { id:'demo-4', title:'Leksehjelp etter skolen', description:'Et sted å få hjelp med lekser et par dager i uka hadde vært nyttig for mange.', category:'Undervisning', upVotes:7, downVotes:1, createdAt:Date.now()-86400000*6 },
  { id:'demo-5', title:'Mer utstyr til utlån', description:'Utlån av baller, hoppetau og brettspill kunne gjort pausene litt morsommere.', category:'Mat og pause', upVotes:6, downVotes:0, createdAt:Date.now()-86400000*3 },
  { id:'demo-6', title:'Bedre skilting i skolebygget', description:'Enkle skilt til rom og avdelinger gjør det lettere for nye elever og besøkende å finne fram.', category:'Annet', upVotes:4, downVotes:2, createdAt:Date.now()-86400000*5 }
];

function isConfigured(){ return firebaseConfig.apiKey !== 'LIM-INN-API-KEY' && firebaseConfig.projectId !== 'LIM-INN-PROSJEKT'; }
function niceDate(value){
  const date = value instanceof Date ? value : new Date(value || Date.now());
  const days = Math.floor((new Date().setHours(0,0,0,0)-new Date(date).setHours(0,0,0,0))/86400000);
  if(days<=0) return 'I dag'; if(days===1) return 'I går'; if(days<7) return `${days} dager siden`;
  return new Intl.DateTimeFormat('no-NO',{day:'numeric',month:'short'}).format(date);
}
function render(){
  const sorted=[...allIdeas].filter(x=>activeTopic==='Alle'||x.category===activeTopic);
  sorted.sort(sortSelect.value==='newest'?(a,b)=>b.createdAt-a.createdAt:(a,b)=>(b.upVotes-b.downVotes)-(a.upVotes-a.downVotes));
  grid.innerHTML='';
  sorted.forEach(idea=>{
    const card=document.createElement('article');card.className='idea-card-item';
    const category=document.createElement('div');category.className='idea-category';category.textContent=idea.category;
    const title=document.createElement('h3');title.textContent=idea.title;
    const desc=document.createElement('p');desc.textContent=idea.description;
    const foot=document.createElement('div');foot.className='idea-card-foot';
    const date=document.createElement('span');date.className='idea-date';date.textContent=niceDate(idea.createdAt);
    const votes=document.createElement('div');votes.className='vote-group';
    const up=document.createElement('button');up.className=`vote-button${idea.myVote==='up'?' voted':''}`;up.type='button';up.setAttribute('aria-label',`Stem opp, ${idea.upVotes} stemmer`);up.textContent=`↑ ${idea.upVotes}`;
    const down=document.createElement('button');down.className=`vote-button down-vote${idea.myVote==='down'?' voted':''}`;down.type='button';down.setAttribute('aria-label',`Stem ned, ${idea.downVotes} stemmer`);down.textContent=`↓ ${idea.downVotes}`;
    up.addEventListener('click',()=>castVote(idea.id,'up'));
    down.addEventListener('click',()=>castVote(idea.id,'down'));
    votes.append(up,down);foot.append(date,votes);card.append(category,title,desc,foot);grid.append(card);
  });
  emptyState.hidden=sorted.length!==0;
  countLabel.textContent=`${allIdeas.length} ${allIdeas.length===1?'idé':'ideer'}`;
}
function showMessage(text,error=false){formMessage.textContent=text;formMessage.classList.toggle('error',error);}

async function castVote(id,direction){
  if(id.startsWith('demo-')){const idea=allIdeas.find(x=>x.id===id);if(idea.myVote===direction)return;if(idea.myVote==='up')idea.upVotes--;if(idea.myVote==='down')idea.downVotes--;idea.myVote=direction;if(direction==='up')idea.upVotes++;else idea.downVotes++;render();return;}
  if(!currentUser){showMessage('Stemmegivning er ikke koblet til ennå.',true);return;}
  try{
    const voteRef=doc(db,'proposals',id,'votes',currentUser.uid);
    const existing=await getDoc(voteRef);
    if(existing.exists()){
      if(existing.data().direction===direction)return;
      await setDoc(voteRef,{direction},{merge:true});
    }else await setDoc(voteRef,{direction,createdAt:serverTimestamp()});
  }catch(e){console.error(e);showMessage('Stemmen ble ikke lagret. Prøv igjen om litt.',true);}
}

function subscribeToIdeas(){
  const q=query(collection(db,'proposals'),where('status','==','approved'));
  const voteUnsubs=new Map();
  onSnapshot(q,snapshot=>{
    const visibleIds=new Set(snapshot.docs.map(item=>item.id));
    for(const [id,unsubscribe] of voteUnsubs){if(!visibleIds.has(id)){unsubscribe();voteUnsubs.delete(id);}}
    allIdeas=snapshot.docs.map(item=>{
      const data=item.data();
      return {id:item.id,title:data.title,description:data.description,category:data.category,upVotes:0,downVotes:0,createdAt:data.createdAt?.toDate?.()||Date.now(),myVote:null};
    });
    snapshot.docs.forEach(item=>{
      if(voteUnsubs.has(item.id)) return;
      const unsubscribe=onSnapshot(collection(db,'proposals',item.id,'votes'),votes=>{
        const idea=allIdeas.find(entry=>entry.id===item.id);
        if(!idea) return;
        idea.upVotes=votes.docs.filter(entry=>entry.data().direction==='up').length;
        idea.downVotes=votes.docs.filter(entry=>entry.data().direction==='down').length;
        idea.myVote=votes.docs.find(entry=>entry.id===currentUser?.uid)?.data().direction||null;
        render();
      });
      voteUnsubs.set(item.id,unsubscribe);
    });
    loadNote.textContent='Oppdateres automatisk når nye godkjente ideer og stemmer kommer inn.';render();
  },error=>{console.error(error);loadNote.textContent='Klarte ikke hente ideene. Kontroller Firebase-oppsettet.';});
}

form.addEventListener('submit',async event=>{
  event.preventDefault();showMessage('');submitButton.disabled=true;submitButton.textContent='Sender …';
  const title=form.elements.title.value.trim();const description=form.elements.description.value.trim();const category=form.elements.category.value;
  if(!title||!description||!category){showMessage('Fyll ut alle feltene før du sender inn.',true);submitButton.disabled=false;submitButton.innerHTML='Send inn forslag <span>↗</span>';return;}
  if(!db||!currentUser){showMessage('Nettsiden er i forhåndsvisning. Koble til Firebase for å sende inn forslag.',true);submitButton.disabled=false;submitButton.innerHTML='Send inn forslag <span>↗</span>';return;}
  try{
    await addDoc(collection(db,'proposals'),{title,description,category,status:'pending',createdBy:currentUser.uid,createdAt:serverTimestamp()});
    form.reset();showMessage('Takk! Forslaget er sendt til gjennomgang.');
  }catch(e){console.error(e);showMessage('Kunne ikke sende inn akkurat nå. Prøv igjen senere.',true);}
  submitButton.disabled=false;submitButton.innerHTML='Send inn forslag <span>↗</span>';
});

document.querySelectorAll('.topic-chip').forEach(chip=>chip.addEventListener('click',()=>{document.querySelector('.topic-chip.active')?.classList.remove('active');chip.classList.add('active');activeTopic=chip.dataset.topic;render();}));
sortSelect.addEventListener('change',render);

if(isConfigured()){
  try{
    const app=initializeApp(firebaseConfig);db=getFirestore(app);auth=getAuth(app);
    currentUser=(await signInAnonymously(auth)).user;
    loadNote.textContent='Henter godkjente forslag …';subscribeToIdeas();
  }catch(e){console.error(e);allIdeas=demoIdeas;loadNote.textContent='Forhåndsvisning: koble Firebase til for å dele ekte ideer og stemmer.';render();}
}else{
  allIdeas=demoIdeas;loadNote.textContent='Forhåndsvisning: koble Firebase til for å dele ekte ideer og stemmer.';render();
}
