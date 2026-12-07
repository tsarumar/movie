'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const movies = window.MOVIES;
  const engine = window.MovieEngine;
  const KEY = 'omar.movie-picker.v1';
  const ids = new Set(movies.map(m => m.id));
  const uid = () => window.crypto?.randomUUID?.() || `p-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const newProfile = alias => ({id:uid(),alias,kind:'entered',ratings:{},times:{}});
  const blank = () => {const p=newProfile('My ratings');return {version:1,active:p.id,profiles:[p],notes:''};};
  let state=blank();
  let storageOK=true;
  let recovery='';
  try {recovery=localStorage.getItem(KEY+'.recovery')||'';const saved=localStorage.getItem(KEY);if(saved){try{state=validateState(JSON.parse(saved));}catch{recovery=saved;localStorage.setItem(KEY+'.recovery',saved);}}} catch {storageOK=false;}
  function validateProfile(p) {
    if(!p || typeof p.id!=='string' || !/^[A-Za-z0-9_-]{1,100}$/.test(p.id) || typeof p.alias!=='string' || !/^[A-Za-z0-9 _-]{1,24}$/.test(p.alias) || !p.ratings || typeof p.ratings!=='object' || Array.isArray(p.ratings)) throw Error('Invalid profile');
    if(p.kind!==undefined&&!['entered','sample'].includes(p.kind))throw Error('Unknown profile type');
    const result={id:p.id,alias:p.alias,kind:p.kind||'entered',ratings:{},times:{}};
    for(const [id,rating] of Object.entries(p.ratings)) {
      if(!ids.has(id) || !Number.isInteger(rating) || rating<1 || rating>5) throw Error('Unknown movie or invalid rating');
      result.ratings[id]=rating;
      const time=p.times?.[id];
      result.times[id]=typeof time==='string' && !Number.isNaN(Date.parse(time)) ? time : null;
    }
    for(const [id,time] of Object.entries(p.times||{}))if(ids.has(id)&&typeof time==='string'&&!Number.isNaN(Date.parse(time)))result.times[id]=time;
    return result;
  }
  function validateState(s) {
    if(!s || s.version!==1 || !Array.isArray(s.profiles) || !s.profiles.length || s.profiles.length>200) throw Error('Invalid collection');
    const profiles=s.profiles.map(validateProfile);
    if(new Set(profiles.map(p=>p.id)).size!==profiles.length) throw Error('Duplicate profiles');
    return {version:1,profiles,active:profiles.some(p=>p.id===s.active)?s.active:profiles[0].id,notes:typeof s.notes==='string'?s.notes.slice(0,20000):''};
  }
  function active(){return state.profiles.find(p=>p.id===state.active);}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(state));storageOK=true;}catch{storageOK=false;}$('storage-warning').hidden=storageOK;}
  function tell(message){$('status').textContent=message;}
  function node(tag,text,className){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el;}
  function option(value,text){const el=node('option',text);el.value=value;return el;}
  const clustering=engine.cluster(movies);
  function profileUI(){
    $('profile').replaceChildren(...state.profiles.map(p=>option(p.id,p.alias+(p.kind==='sample'?' (sample)':''))));
    $('profile').value=state.active;
    $('profile-count').textContent=`${Object.keys(active().ratings).length} of 15 rated`;
    $('notes').value=state.notes;
    $('sample-warning').hidden=active().kind!=='sample';
  }
  function rate(id,value){
    const p=active();if(value){p.ratings[id]=Number(value);}else{delete p.ratings[id];}p.times[id]=new Date().toISOString();
    save();profileUI();renderRecommendations();renderCollection();tell(`Saved ${movies.find(m=>m.id===id).title} for ${p.alias}.`);
  }
  function card(movie,recommendation){
    const article=node('article',undefined,'card');article.dataset.movie=movie.id;
    const img=node('img');img.src=movie.image;img.alt=`Genre illustration for ${movie.title}`;img.width=480;img.height=240;
    const body=node('div',undefined,'card-body');
    body.append(node('h2',movie.title),node('p',`${movie.year} · ${movie.duration} · ${movie.certificate}`,'meta'));
    if(recommendation)body.append(node('p',`Preference match: ${recommendation.score.toFixed(3)}`,'match'),node('p',recommendation.reason,'reason'));
    body.append(node('p',movie.description,'description'),node('p',movie.genres.join(' · '),'genres'));
    const label=node('label','Your rating');const select=node('select');select.setAttribute('aria-label',`Rate ${movie.title}`);
    select.append(option('','Not seen / not rated'),...Array.from({length:5},(_,i)=>option(String(i+1),`${i+1} — ${['Disliked a lot','Disliked','Neutral','Liked','Loved'][i]}`)));
    select.value=String(active().ratings[movie.id]||'');select.addEventListener('change',()=>{rate(movie.id,select.value);});label.append(select);body.append(label);article.append(img,body);return article;
  }
  function renderMovies(){
    const query=$('search').value.trim().toLowerCase(),genre=$('genre').value,group=$('group').value;
    const shown=movies.filter((m,i)=>(!query||`${m.title} ${m.description}`.toLowerCase().includes(query))&&(!genre||m.genres.includes(genre))&&(group===''||String(clustering.labels[i])===group));
    $('movie-grid').replaceChildren(...shown.map(m=>card(m)));
    if(!shown.length)$('movie-grid').append(node('p','No films match these filters. Clear the search or choose All genres / All groups.','empty'));
    $('results-count').textContent=`${shown.length} of ${movies.length} films`;
  }
  function renderRecommendations(){
    const ratings=active().ratings,rows=engine.recommend(movies,ratings,$('method').value);
    $('recommendation-grid').replaceChildren(...rows.slice(0,5).map(r=>card(movies.find(m=>m.id===r.id),r)));
    $('recommendation-summary').textContent=rows.length?`Top ${Math.min(rows.length,5)} unseen films for ${active().alias}. Similarities use genres only; plots and images are shown for browsing.`:'';
    if(!rows.length){
      const text=Object.keys(ratings).length===movies.length?'You have rated all 15 films. There are no unseen films left in this small catalogue. Use a new profile for another person.':'Rate at least one film above or below 3 to get a personal recommendation. Three or more ratings usually give a more useful profile.';
      $('recommendation-grid').append(node('p',text,'empty'));
    }
  }
  function renderCollection(){
    const counts=state.profiles.map(p=>({p,n:Object.keys(p.ratings).length}));
    const regular=counts.filter(x=>x.p.kind!=='sample'),ready=regular.filter(x=>x.n>=10).length,total=regular.reduce((sum,x)=>sum+x.n,0),samples=counts.filter(x=>x.p.kind==='sample').reduce((sum,x)=>sum+x.n,0);
    $('collection-summary').textContent=`${total} entered ratings · ${samples} sample ratings · ${ready} regular profile(s) with 10–15 ratings. Samples do not count toward collection. Profile counts do not verify who entered the ratings.`;
    $('collection-table').replaceChildren(...counts.map(({p,n})=>{const tr=node('tr');tr.append(node('td',p.alias),node('td',p.kind==='sample'?'Sample':'Entered'),node('td',String(n)),node('td',p.kind==='sample'?'Example only':n>=10?'10–15 target reached':`${10-n} more to reach 10`));return tr;}));
    $('readiness').textContent=ready?`Software and collection tools are available. ${ready} profile(s) have at least 10 ratings. Check that they are genuine friend responses, then attach the exported dataset and update the report’s collection section before submission.`:'Software is ready to demonstrate. The friends’ ratings requirement is still pending. Collect genuine responses before treating the whole assignment as complete.';
  }
  function show(view){
    document.querySelectorAll('.view').forEach(el=>el.hidden=el.id!==`${view}-view`);
    document.querySelectorAll('nav button').forEach(el=>{el.classList.toggle('active',el.dataset.view===view);el.setAttribute('aria-current',el.dataset.view===view?'page':'false');});
    if(view==='movies')renderMovies();if(view==='recommendations')renderRecommendations();if(view==='collection')renderCollection();
    try{history.replaceState(null,'',`#${view}`);}catch{/* Some local-file browsers restrict history updates. The view still works. */}
  }
  function download(name,content,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=node('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);tell(`Downloaded ${name}. Keep it before leaving this computer.`);}
  function backup(profiles){return JSON.stringify({schema:'movie-picker-ratings-v1',version:1,exportedAt:new Date().toISOString(),catalogIds:[...ids],profiles,notes:state.notes},null,2);}
  function exportFile(profiles){download(`Movie_Picker_${profiles.length===1?profiles[0].alias.replace(/ /g,'_'):'Collection'}.json`,backup(profiles),'application/json');}
  $('export-active').addEventListener('click',()=>exportFile([active()]));$('export-all').addEventListener('click',()=>exportFile(state.profiles));
  $('export-csv').addEventListener('click',()=>{const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const rows=[['profile_id','profile_code','movie_id','title','rating','rated_at']];for(const p of state.profiles.filter(p=>p.kind!=='sample'))for(const [id,rating]of Object.entries(p.ratings))rows.push([p.id,p.alias,id,movies.find(m=>m.id===id).title,rating,p.times[id]||'']);download('friends_ratings.csv',rows.map(r=>r.map(q).join(',')).join('\r\n')+'\r\n','text/csv;charset=utf-8');});
  function importCollection(incoming){
      if(incoming.schema!=='movie-picker-ratings-v1'||incoming.version!==1||!Array.isArray(incoming.catalogIds)||[...ids].some(id=>!incoming.catalogIds.includes(id))||incoming.catalogIds.length!==ids.size)throw Error('This is not a ratings file for this catalogue.');
      if(!Array.isArray(incoming.profiles)||!incoming.profiles.length||incoming.profiles.length>200)throw Error('Invalid profile list.');
      const profiles=incoming.profiles.map(validateProfile);
      if(new Set(profiles.map(p=>p.id)).size!==profiles.length)throw Error('Duplicate profile identifiers.');
      const combined=structuredClone(state.profiles);
      let updated=0;
      for(const p of profiles){const existing=combined.find(x=>x.id===p.id);if(!existing){combined.push(p);updated++;continue;}if(existing.kind!==p.kind)throw Error('A profile cannot change between sample and entered data.');for(const id of new Set([...Object.keys(p.ratings),...Object.keys(p.times)])){const old=Date.parse(existing.times[id]||'')||0,latest=Date.parse(p.times[id]||'')||0;if(latest>old||(!old&&!latest&&!(id in existing.ratings)&&id in p.ratings)){if(id in p.ratings)existing.ratings[id]=p.ratings[id];else delete existing.ratings[id];existing.times[id]=p.times[id];updated++;}}}
      if(combined.length>200)throw Error('The collection limit is 200 profiles.');
      if(typeof incoming.notes==='string'&&incoming.notes.trim()&&!state.notes.includes(incoming.notes.trim()))state.notes=(state.notes+(state.notes?'\n\nImported notes:\n':'')+incoming.notes.trim()).slice(0,20000);
      state.profiles=combined;
      if(!Object.keys(active().ratings).length&&profiles.some(p=>Object.keys(p.ratings).length))state.active=profiles.find(p=>Object.keys(p.ratings).length).id;
      save();profileUI();renderMovies();renderRecommendations();renderCollection();tell(`Imported successfully. ${updated} profile or rating update(s); existing newer answers were kept. Notes were merged. Using ${active().alias}.`);
  }
  $('import').addEventListener('change',async event=>{
    const file=event.target.files?.[0];if(!file)return;
    try{if(file.size>2e6)throw Error('The file is larger than 2 MB.');importCollection(JSON.parse(await file.text()));}
    catch(error){tell(`Import failed: ${error.message} Your existing ratings were kept.`);}finally{event.target.value='';}
  });
  $('show-backup').addEventListener('click',()=>{$('backup-text').value=backup([active()]);tell('Backup text is ready. Select and copy the whole text.');});
  $('import-text').addEventListener('click',()=>{try{const text=$('paste-import').value;if(text.length>2e6)throw Error('The text is larger than 2 MB.');importCollection(JSON.parse(text));$('paste-import').value='';}catch(error){tell(`Import failed: ${error.message} Your existing ratings were kept.`);}});
  $('load-examples').addEventListener('click',()=>{try{if(!window.SAMPLE_RATINGS)throw Error('The example file is missing. Copy the complete folder again.');importCollection(structuredClone(window.SAMPLE_RATINGS));tell('Loaded sample profiles for demonstration. They do not count as real participant responses.');}catch(error){tell(error.message);}});
  $('remove-examples').addEventListener('click',()=>{state.profiles=state.profiles.filter(p=>p.kind!=='sample');if(!state.profiles.length)state.profiles.push(newProfile('My ratings'));if(!state.profiles.some(p=>p.id===state.active))state.active=state.profiles[0].id;save();profileUI();renderMovies();renderRecommendations();renderCollection();tell('Sample profiles removed. Regular profiles were kept.');});
  $('profile').addEventListener('change',()=>{state.active=$('profile').value;save();profileUI();renderMovies();renderRecommendations();tell(`Using ${active().alias}.`);});
  $('new-profile').addEventListener('click',()=>{$('profile-dialog').returnValue='cancel';$('profile-code').value='';$('profile-dialog').showModal();});
  $('profile-dialog').addEventListener('cancel',()=>{$('profile-dialog').returnValue='cancel';});
  $('profile-dialog').addEventListener('close',()=>{if($('profile-dialog').returnValue!=='create')return;const alias=$('profile-code').value.trim();if(!/^[A-Za-z0-9 _-]{1,24}$/.test(alias)){tell('Enter a profile code containing letters or numbers.');return;}if(state.profiles.length>=200){tell('The collection limit is 200 profiles.');return;}const p=newProfile(alias);state.profiles.push(p);state.active=p.id;save();profileUI();renderMovies();renderRecommendations();renderCollection();show('movies');tell(`Created ${alias}. Let this person enter their own ratings.`);});
  $('delete-profile').addEventListener('click',()=>{if(!confirm(`Remove ${active().alias} from this browser? Save a backup first.`))return;state.profiles=state.profiles.filter(p=>p.id!==state.active);if(!state.profiles.length)state.profiles.push(newProfile('My ratings'));state.active=state.profiles[0].id;save();profileUI();renderMovies();renderRecommendations();renderCollection();tell('Profile removed from this browser.');});
  $('notes').addEventListener('input',()=>{state.notes=$('notes').value.slice(0,20000);save();});
  $('save-notes').addEventListener('click',()=>download('Movie_Picker_Notes.txt',`Omar Zid — Movie Picker\nSaved: ${new Date().toLocaleString()}\n\n${state.notes}\n\n${$('collection-summary').textContent}\n`,'text/plain;charset=utf-8'));
  document.querySelectorAll('nav button').forEach(el=>el.addEventListener('click',()=>show(el.dataset.view)));
  document.querySelector('.brand').addEventListener('click',event=>{event.preventDefault();show('movies');});
  window.addEventListener('hashchange',()=>{const view=location.hash.slice(1);if(['movies','recommendations','collection','project'].includes(view))show(view);});
  $('back-rate').addEventListener('click',()=>show('movies'));
  ['search','genre','group'].forEach(id=>$(id).addEventListener(id==='search'?'input':'change',renderMovies));
  $('method').addEventListener('change',renderRecommendations);
  $('genre').append(...[...new Set(movies.flatMap(m=>m.genres))].sort().map(g=>option(g,g)));
  $('group').append(...clustering.groups.map(g=>option(String(g.id),`${g.name} (${g.movieIds.length})`)));
  $('cluster-summary').textContent=`Selected: ${clustering.algorithm}, ${clustering.k} groups, silhouette ${clustering.silhouette.toFixed(4)}. Clustering uses genres only. Times vary by computer; small differences are not evidence of universal superiority.`;
  $('cluster-table').replaceChildren(...clustering.comparisons.map(c=>{const tr=node('tr');if(c.algorithm===clustering.algorithm&&c.k===clustering.k)tr.className='selected';tr.append(node('td',c.algorithm),node('td',String(c.k)),node('td',c.silhouette.toFixed(4)),node('td',c.milliseconds.toFixed(3)));return tr;}));
  if(location.protocol==='file:'){$('download-project').hidden=true;}
  $('recovery-warning').hidden=!recovery;
  $('recover').addEventListener('click',()=>download('Movie_Picker_Recovery.txt',recovery,'text/plain;charset=utf-8'));
  profileUI();renderMovies();renderRecommendations();renderCollection();$('storage-warning').hidden=storageOK;
  show(['movies','recommendations','collection','project'].includes(location.hash.slice(1))?location.hash.slice(1):'movies');
})();
