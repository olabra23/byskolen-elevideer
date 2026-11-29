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
const successPanel = document.querySelector('#success-panel');
const sortSelect = document.querySelector('#sort-select');
const completedToggle = document.querySelector('#completed-toggle');
const completedToggleLabel = document.querySelector('#completed-toggle-label');
const ideasTitleText = document.querySelector('#ideas-title-text');
const emptyTitle = document.querySelector('#empty-title');
const emptyDescription = document.querySelector('#empty-description');
const emptyCta = document.querySelector('#empty-cta');
let allIdeas = [];
let completedIdeas = [];
let showingCompleted = false;
let completedLoadError = false;
let voteUnsubs = new Map();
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
  const visibleIdeas = showingCompleted ? completedIdeas : allIdeas;
  const sorted=[...visibleIdeas];
  sorted.sort(showingCompleted || sortSelect.value==='newest'?(a,b)=>b.createdAt-a.createdAt:(a,b)=>(b.upVotes-b.downVotes)-(a.upVotes-a.downVotes));
  grid.innerHTML='';
  sorted.forEach(idea=>{
    const card=document.createElement('article');card.className='idea-card-item';
    const title=document.createElement('h3');title.textContent=idea.title;
    const desc=document.createElement('p');desc.textContent=idea.description;
    const foot=document.createElement('div');foot.className='idea-card-foot';
    const date=document.createElement('span');date.className='idea-date';date.textContent=niceDate(idea.createdAt);
    foot.append(date);
    if(showingCompleted){
      card.classList.add('completed-card');
      const badge=document.createElement('span');badge.className='completed-badge';badge.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg><span>Gjennomført</span>';
      card.append(badge,title,desc,foot);
    }else{
      const votes=document.createElement('div');votes.className='vote-group';
      const up=document.createElement('button');up.className=`vote-button${idea.myVote==='up'?' voted':''}`;up.type='button';up.setAttribute('aria-label',`Stem opp, ${idea.upVotes} stemmer`);up.innerHTML=`<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3M4 7l4-4 4 4"/></svg><span>${idea.upVotes}</span>`;
      const down=document.createElement('button');down.className=`vote-button down-vote${idea.myVote==='down'?' voted':''}`;down.type='button';down.setAttribute('aria-label',`Stem ned, ${idea.downVotes} stemmer`);down.innerHTML=`<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M4 9l4 4 4-4"/></svg><span>${idea.downVotes}</span>`;
      up.addEventListener('click',()=>{pulseVote(up);castVote(idea.id,'up');});
      down.addEventListener('click',()=>{pulseVote(down);castVote(idea.id,'down');});
      votes.append(up,down);foot.append(votes);card.append(title,desc,foot);
    }
    grid.append(card);
  });
  emptyState.hidden=sorted.length!==0;
  const count=visibleIdeas.length;
  countLabel.textContent=`${count} ${count===1?'idé':'ideer'}`;
  ideasTitleText.textContent=showingCompleted?'Gjennomførte ideer':'Se alle ideer';
  completedToggleLabel.textContent=showingCompleted?'Alle ideer':'Gjennomførte';
  completedToggle.setAttribute('aria-pressed',String(showingCompleted));
  emptyTitle.textContent=showingCompleted?'Ingen gjennomførte ideer ennå':'Ingen godkjente ideer ennå';
  emptyDescription.textContent=showingCompleted?'Ideer vises her når de er gjennomført.':'Du kan sende inn det første forslaget.';
  emptyCta.hidden=showingCompleted;
  if(showingCompleted){
    loadNote.textContent=completedLoadError?'Kan ikke hente gjennomførte ideer. Firebase-reglene må oppdateres.':'Oppdateres automatisk når forslag markeres som gjennomført.';
  }else if(db){
    loadNote.textContent='Oppdateres automatisk når nye godkjente ideer og stemmer kommer inn.';
  }
}
function pulseVote(button){
  button.classList.remove('vote-feedback');
  void button.offsetWidth;
  button.classList.add('vote-feedback');
  button.addEventListener('animationend',()=>button.classList.remove('vote-feedback'),{once:true});
}
function showMessage(text,error=false){formMessage.textContent=text;formMessage.classList.toggle('error',error);}

const viewNames = new Set(['hjem', 'ideer', 'send-inn', 'slik-funker-det']);
function showView(name, updateHash=true){
  const view = viewNames.has(name) ? name : 'hjem';
  document.body.classList.toggle('is-home', view === 'hjem');
  document.querySelectorAll('.app-view').forEach(section => {
    section.hidden = section.dataset.view !== view;
  });
  document.querySelectorAll('[data-view-link]').forEach(link => {
    if (link.dataset.viewLink === view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (updateHash && location.hash !== `#${view}`) history.pushState(null, '', `#${view}`);
  window.scrollTo({top: 0, behavior: 'smooth'});
}

document.querySelectorAll('[data-view-link]').forEach(link => {
  link.addEventListener('click', event => {
    event.preventDefault();
    showView(link.dataset.viewLink);
  });
});
window.addEventListener('popstate', () => showView(location.hash.slice(1), false));
showView(location.hash.slice(1) || 'hjem', false);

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
  const approvedQuery=query(collection(db,'proposals'),where('status','==','approved'));
  const completedQuery=query(collection(db,'proposals'),where('status','==','completed'));
  onSnapshot(approvedQuery,snapshot=>{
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
    render();
  },error=>{console.error(error);loadNote.textContent='Klarte ikke hente ideene. Kontroller Firebase-oppsettet.';});
  onSnapshot(completedQuery,snapshot=>{
    completedLoadError=false;
    completedIdeas=snapshot.docs.map(item=>{
      const data=item.data();
      return {id:item.id,title:data.title,description:data.description,createdAt:data.createdAt?.toDate?.()||Date.now()};
    });
    render();
  },error=>{console.error(error);completedLoadError=true;render();});
}

form.addEventListener('submit',async event=>{
  event.preventDefault();showMessage('');submitButton.disabled=true;submitButton.textContent='Sender …';
  const title=form.elements.title.value.trim();const description=form.elements.description.value.trim();
  if(!title||!description){showMessage('Fyll ut begge feltene før du sender inn.',true);submitButton.disabled=false;submitButton.textContent='Send inn forslag';return;}
  if(!db||!currentUser){showMessage('Nettsiden er i forhåndsvisning. Koble til Firebase for å sende inn forslag.',true);submitButton.disabled=false;submitButton.textContent='Send inn forslag';return;}
  try{
    await addDoc(collection(db,'proposals'),{title,description,category:'Annet',status:'pending',createdBy:currentUser.uid,createdAt:serverTimestamp()});
    form.reset();form.hidden=true;successPanel.hidden=false;
  }catch(e){console.error(e);showMessage('Kunne ikke sende inn akkurat nå. Prøv igjen senere.',true);}
  submitButton.disabled=false;submitButton.textContent='Send inn forslag';
});
sortSelect.addEventListener('change',render);
completedToggle.addEventListener('click',()=>{
  showingCompleted=!showingCompleted;
  if(showingCompleted) sortSelect.value='newest';
  render();
});

if(isConfigured()){
  try{
    const app=initializeApp(firebaseConfig);db=getFirestore(app);auth=getAuth(app);
    currentUser=(await signInAnonymously(auth)).user;
    loadNote.textContent='Henter godkjente forslag …';subscribeToIdeas();
  }catch(e){console.error(e);allIdeas=demoIdeas;loadNote.textContent='Forhåndsvisning: koble Firebase til for å dele ekte ideer og stemmer.';render();}
}else{
  allIdeas=demoIdeas;loadNote.textContent='Forhåndsvisning: koble Firebase til for å dele ekte ideer og stemmer.';render();
}
