'use strict';
(() => {
  const $=id=>document.getElementById(id),steps=window.LEARN_STEPS,questions=window.LEARN_QUESTIONS;
  const engine=window.MovieEngine,movies=window.MOVIES,TOTAL=20*60*1000,KEY='omar.movie-picker.learn.v1';
  const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const blank=()=>({version:1,started:false,stage:0,remainingMs:TOTAL,running:false,startedAt:0,finished:false,finishReason:null,untimed:false,units:{},drill:{pitch:false,ids:[],results:{}}});
  let state=blank();
  try{
    const raw=JSON.parse(localStorage.getItem(KEY)||'null');
    if(raw&&raw.version===1&&Number.isInteger(raw.stage)&&raw.stage>=0&&raw.stage<steps.length&&Number.isFinite(raw.remainingMs)&&raw.remainingMs>=0&&raw.remainingMs<=TOTAL){
      state={...blank(),started:raw.started===true,stage:raw.stage,remainingMs:raw.remainingMs,running:raw.running===true&&raw.untimed!==true&&raw.finished!==true,startedAt:Number.isFinite(raw.startedAt)?Math.min(raw.startedAt,Date.now()):Date.now(),finished:raw.finished===true,finishReason:raw.finishReason==='timeout'?'timeout':'complete',untimed:raw.untimed===true};
      for(const s of steps){const u=raw.units?.[s.id];if(u&&typeof u==='object')state.units[s.id]={quiz:u.quiz===true,spoken:u.spoken===true,activity:u.activity===true,helped:u.helped===true,done:u.done===true,answer:Number.isInteger(u.answer)&&u.answer>=0&&u.answer<3?u.answer:null,picks:Array.isArray(u.picks)?u.picks.filter(x=>typeof x==='string'&&x.length<50).slice(0,20):[]};}
      if(raw.drill&&typeof raw.drill==='object'){
        state.drill.pitch=raw.drill.pitch===true;
        state.drill.ids=Array.isArray(raw.drill.ids)?[...new Set(raw.drill.ids)].filter(id=>questions.some(q=>q.id===id)).slice(0,6):[];
        for(const q of questions)if(['got','revisit'].includes(raw.drill.results?.[q.id]))state.drill.results[q.id]=raw.drill.results[q.id];
      }
    }
  }catch{$('save-warning').hidden=false;}
  const unit=()=>state.units[steps[state.stage].id]||=( {quiz:false,spoken:false,activity:false,helped:false,done:false,answer:null,picks:[]} );
  function save(){try{localStorage.setItem(KEY,JSON.stringify(state));$('save-warning').hidden=true;}catch{$('save-warning').hidden=false;}}
  function remaining(){return Math.max(0,state.remainingMs-(state.running?Math.max(0,Date.now()-state.startedAt):0));}
  function stopTimer(){state.remainingMs=remaining();state.running=false;state.startedAt=0;}
  const format=ms=>{const sec=Math.ceil(ms/1000);return `${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`;};
  function tick(){const r=remaining();$('timer').textContent=state.untimed?'Untimed':format(r);$('time-fill').style.width=`${r/TOTAL*100}%`;$('pause').hidden=!state.started||state.finished||r===0||state.untimed;$('pause').textContent=state.running?'Pause':'Resume';if(state.running&&r<=0)finishCourse(true);}
  function feedback(id,text,good){const el=$(id);el.textContent=text;el.className=`feedback ${good?'good':'try'}`;}
  function markActivity(){unit().activity=true;save();updateGate();}
  function rememberPick(value){const u=unit();if(!u.picks.includes(value))u.picks.push(value);save();}
  function updateGate(){
    const u=unit(),last=state.stage===steps.length-1;
    const ready=last?(state.drill.pitch&&state.drill.ids.length===6&&state.drill.ids.every(id=>state.drill.results[id])):(u.spoken&&(u.quiz||u.helped)&&(u.activity||u.helped));
    $('next').disabled=!ready;
    $('next').textContent=last?'Finish the practice':'Next small step';
    $('next-hint').textContent=ready?'Move on when you can explain the idea simply.':last?'Say the opening and try the six questions. You can compare answers after speaking.':'Try the small task, answer the question, then say one sentence aloud. If stuck, use “Show me” to keep moving.';
  }
  function drawLadder(){
    $('ladder').innerHTML=steps.map((s,i)=>`<li><button data-rung="${i}" class="${i===state.stage?'current ':''}${state.units[s.id]?.done?'done':''}" ${i===state.stage?'aria-current="step"':''}><span class="rung">${state.units[s.id]?.done?'✓':i+1}</span><span class="label">${escape(s.word)}<small>${s.minutes} min</small></span></button></li>`).join('');
    document.querySelectorAll('[data-rung]').forEach(button=>button.addEventListener('click',()=>go(Number(button.dataset.rung))));
    $('progress-label').textContent=`${steps.filter(s=>state.units[s.id]?.done).length} of 10 steps practised. You can revisit any step.`;
  }
  function activityHTML(s){
    switch(s.id){
      case 'data':return `<div class="activity"><h2>Put each thing in the right box</h2><div class="classify">${[['TV-MA','certificate'],['4 out of 5','preference'],['150 example ratings','example']].map(([label,key])=>`<label><b>${label}</b><select data-sort="${key}" aria-label="Classify ${label}"><option value="">Choose a box</option><option value="certificate">Film age certificate</option><option value="preference">A preference rating</option><option value="example">Generated demonstration</option></select></label>`).join('')}</div><button id="sort-check">Check the boxes</button><p id="activity-feedback" class="feedback" role="status"></p><details><summary>Keep the source numbers on your pocket sheet</summary><p>Saved source: 7,787 listings, including 5,377 movies. This project selected 15 movies. You do not need to memorise those source totals.</p></details></div>`;
      case 'features':return `<div class="activity"><h2>Which labels belong to Inception?</h2><p>Click its three source genres. Then check.</p><div class="chip-row">${['Action & Adventure','Sci-Fi & Fantasy','Thrillers','Dramas','Horror Movies'].map(x=>`<button class="chip" data-feature="${escape(x)}" aria-pressed="false">${escape(x)}</button>`).join('')}</div><button id="feature-check">Check my labels</button><p id="activity-feedback" class="feedback" role="status"></p><details><summary>Why divide by vector length?</summary><p>Three present labels start as [1,1,1]. Dividing each by √3 makes the vector length 1. This keeps “more genre labels” from simply meaning “a longer vector”. The real catalogue has ten dimensions.</p></details></div>`;
      case 'clustering':return `<div class="activity"><h2>Compare the two methods</h2><div class="chip-row"><button data-algo="centres" class="chip" aria-pressed="false">K-means: centres</button><button data-algo="merges" class="chip" aria-pressed="false">Average linkage: merges</button></div><p id="algo-explanation">Tap each method once. They are two ways to form groups from the same genre features.</p><p id="activity-feedback" class="feedback" role="status"></p></div>`;
      case 'selection':return `<div class="activity"><h2>Tap the highest separation score</h2><p class="small">The same 15 films and genre features in every comparison. Display scale: 0 to 0.50.</p><div id="comparison-bars" class="bars"></div><p id="activity-feedback" class="feedback" role="status"></p><details><summary>What is silhouette actually calculating?</summary><p>Compare a film’s average distance inside its own group (a) with its smallest average distance to another group (b): <code>(b − a) / max(a,b)</code>. Range: −1 to 1. Near 1 means clearly separated; near 0 means a boundary; negative suggests another group is closer.</p><p>Singletons score 0 here. The selected 0.4743 describes this small genre representation, not a human success rate. Both methods run quickly on 15 films.</p></details></div>`;
      case 'similarity':return `<div class="activity"><h2>Two ways to measure this pair</h2><div class="chip-row"><button class="chip" data-sim="cosine" aria-pressed="true">Cosine</button><button class="chip" data-sim="jaccard" aria-pressed="false">Jaccard</button></div><div class="formula-box"><output id="similarity-value"></output><p id="similarity-explanation"></p></div><p id="activity-feedback" class="feedback" role="status">Tap both methods. Neither value is a predicted rating.</p></div>`;
      case 'ratings':return `<div class="activity"><h2>Change your only rating: Inception</h2><p>This is a teaching calculation, separate from your saved film profiles. Watch The Matrix, one unseen candidate.</p><div class="chip-row">${[1,3,5].map(r=>`<button class="chip" data-rating="${r}" aria-pressed="${r===5}">${r} / 5 · ${r===1?'dislike':r===3?'neutral':'love'}</button>`).join('')}</div><div class="formula-box"><p id="rating-weight"></p><output id="rating-score"></output><p id="rating-explanation"></p></div><p id="activity-feedback" class="feedback" role="status">Try all three: love, neutral, dislike.</p><details><summary>The full formula and a harder follow-up</summary><p><code>score = sum((rating−3) × similarity) / sum(|rating−3|)</code>.</p><p>With Inception rated 5 and Insidious rated 1, The Matrix scores 0.4082. Its overlap with the liked film adds evidence; the total absolute weight is now 4. With only one non-neutral rating, 4 and 5 give the same match score because the weight cancels. Scores are not probabilities or star predictions.</p></details></div>`;
      case 'demo':return `<div class="activity"><h2>Your tiny live demonstration</h2><ol><li>Show a film and use the Group filter.</li><li>Collect ratings: expand Example ratings, then Try sample data.</li><li>For you: show one unseen suggestion and read its reason. Keep the sample label.</li></ol><a class="button" href="https://tsarumar.github.io/movie/#collection" target="_blank" rel="noopener">Open the project in another tab</a><p class="small">Come back here afterwards. Your practice timer keeps running. These steps do not require deleting any existing ratings.</p><div class="checklist">${[['film','I showed a film and a group.'],['recommendation','I showed an unseen suggestion and its reason.']].map(([id,label])=>`<label><input type="checkbox" data-demo="${id}">${label}</label>`).join('')}</div><p id="activity-feedback" class="feedback" role="status"></p></div>`;
      case 'limits':return `<div class="activity"><h2>Point to where the work happens</h2><div class="code-tabs"><button data-file="catalog">catalog.js</button><button data-file="engine">engine.js</button><button data-file="app">app.js</button></div><p id="file-explanation" style="margin-top:14px">Tap each file. You do not need to recite its source code to explain its job.</p><p id="activity-feedback" class="feedback" role="status"></p><details><summary>What evidence would a real evaluation use?</summary><p>Hold out a genuine person’s latest eligible liked film. Build the preference profile from at least three strictly earlier ratings, then see whether the held-out film appears in the top three. Compare cosine, Jaccard and a popularity baseline using only earlier answers.</p><p>HitRate@3 counts a hit. With only one relevant held-out item, Precision@3 is hit/3, so its maximum is 1/3. The included evaluation is pending: no human accuracy has been established.</p></details></div>`;
      default:return '';
    }
  }
  function bindActivity(s){
    if(s.id==='purpose'){unit().activity=true;return;}
    if(s.id==='data')$('sort-check').addEventListener('click',()=>{const fields=[...document.querySelectorAll('[data-sort]')];const ok=fields.every(el=>el.value===el.dataset.sort);feedback('activity-feedback',ok?'Yes: certificate, preference, example. Three different meanings.':'Check again: TV-MA is a certificate; 4/5 is a preference; 150 examples are generated data.',ok);if(ok)markActivity();});
    if(s.id==='features'){
      document.querySelectorAll('[data-feature]').forEach(button=>button.addEventListener('click',()=>button.setAttribute('aria-pressed',String(button.getAttribute('aria-pressed')!=='true'))));
      $('feature-check').addEventListener('click',()=>{const picked=[...document.querySelectorAll('[data-feature][aria-pressed="true"]')].map(el=>el.dataset.feature);const correct=movies.find(m=>m.title==='Inception').genres;const ok=picked.length===correct.length&&correct.every(x=>picked.includes(x));feedback('activity-feedback',ok?'Yes. Present labels become 1; absent labels become 0.':'Use exactly these source labels: Action & Adventure, Sci-Fi & Fantasy, Thrillers.',ok);if(ok)markActivity();});
    }
    if(s.id==='clustering')document.querySelectorAll('[data-algo]').forEach(button=>button.addEventListener('click',()=>{
      document.querySelectorAll('[data-algo]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      $('algo-explanation').textContent=button.dataset.algo==='centres'?'K-means starts with k centres, assigns each film to its closest centre, then recalculates those average centres. Repeat until assignments settle.':'Average linkage starts with each film alone, joins the two closest groups using average member-to-member distance, and repeats until k groups remain.';
      rememberPick(button.dataset.algo);if(unit().picks.includes('centres')&&unit().picks.includes('merges')){feedback('activity-feedback','Same genre features; two different grouping procedures.',true);markActivity();}
    }));
    if(s.id==='selection'){
      const result=engine.cluster(movies);
      $('comparison-bars').innerHTML=result.comparisons.map((c,i)=>`<button class="bar-choice" data-config="${i}" aria-pressed="false"><span>${escape(c.algorithm)} · k=${c.k}</span><span class="bar-track" aria-hidden="true"><span class="bar-value" style="display:block;width:${Math.max(0,c.silhouette)/.5*100}%"></span></span><b>${c.silhouette.toFixed(4)}</b></button>`).join('');
      document.querySelectorAll('[data-config]').forEach(button=>button.addEventListener('click',()=>{const c=result.comparisons[Number(button.dataset.config)],ok=c.algorithm===result.algorithm&&c.k===result.k;document.querySelectorAll('[data-config]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));feedback('activity-feedback',ok?'Correct: average linkage, five groups, 0.4743. This is the highest silhouette here.':'That is one comparison. Find the largest silhouette number among all eight.',ok);if(ok)markActivity();}));
    }
    if(s.id==='similarity'){
      const vectors=engine.features(movies).vectors,a=movies.findIndex(m=>m.title==='Inception'),b=movies.findIndex(m=>m.title==='The Matrix');
      const update=method=>{document.querySelectorAll('[data-sim]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.sim===method)));const value=method==='cosine'?engine.cosine(vectors[a],vectors[b]):engine.jaccard(vectors[a],vectors[b]);$('similarity-value').textContent=value.toFixed(4);$('similarity-explanation').textContent=method==='cosine'?'Cosine: 2 shared labels / (√3 × √2). Adjust overlap for both vector lengths.':'Jaccard: 2 shared labels / 3 distinct labels. Count intersection divided by union.';rememberPick(method);if(unit().picks.includes('cosine')&&unit().picks.includes('jaccard'))markActivity();};
      document.querySelectorAll('[data-sim]').forEach(b=>b.addEventListener('click',()=>update(b.dataset.sim)));update('cosine');
    }
    if(s.id==='ratings'){
      const inception=movies.find(m=>m.title==='Inception'),matrix=movies.find(m=>m.title==='The Matrix');
      const update=rating=>{const recommendation=engine.recommend(movies,{[inception.id]:rating}).find(row=>row.id===matrix.id);document.querySelectorAll('[data-rating]').forEach(el=>el.setAttribute('aria-pressed',String(Number(el.dataset.rating)===rating)));$('rating-weight').textContent=`Rating ${rating} − 3 = ${rating-3>0?'+':''}${rating-3} preference weight`;$('rating-score').textContent=rating===3?'No preference score':recommendation.score.toFixed(4);$('rating-score').className=rating>3?'positive':rating<3?'negative':'';$('rating-explanation').textContent=rating===3?'No positive or negative evidence. The app asks for a non-neutral rating. Inception still counts as already rated.':rating>3?'Genre overlap with the liked film raises The Matrix’s score. It is still an unseen candidate.':'Genre overlap with the disliked film lowers The Matrix’s score. Films with less disliked overlap can rank higher.';rememberPick(String(rating));if(['1','3','5'].every(x=>unit().picks.includes(x))){markActivity();feedback('activity-feedback','You saw positive evidence, no preference, and negative evidence.',true);}};
      document.querySelectorAll('[data-rating]').forEach(b=>b.addEventListener('click',()=>update(Number(b.dataset.rating))));update(5);
    }
    if(s.id==='demo')document.querySelectorAll('[data-demo]').forEach(el=>el.addEventListener('change',()=>{const all=[...document.querySelectorAll('[data-demo]')].every(x=>x.checked);feedback('activity-feedback',all?'Good. The clicks support the explanation you will give.':'Show both parts, then return here.',all);if(all)markActivity();}));
    if(s.id==='limits')document.querySelectorAll('[data-file]').forEach(button=>button.addEventListener('click',()=>{const explanations={catalog:'catalog.js contains the 15 film records: titles, descriptions, genres and other display facts.',engine:'engine.js turns genres into features, compares clustering methods, and calculates unseen-film preference scores.',app:'app.js connects the controls to the engine, saves profiles in local browser storage, and handles imports and exports.'};$('file-explanation').textContent=explanations[button.dataset.file];rememberPick(button.dataset.file);if(['catalog','engine','app'].every(x=>unit().picks.includes(x))){feedback('activity-feedback','Data, calculations, and interface: three different jobs.',true);markActivity();}}));
  }
  function drawQuiz(s){
    const u=unit(),offset=state.stage%3,order=s.options.map((_,i)=>(i+offset)%3);
    $('choices').innerHTML=order.map(i=>`<button data-choice="${i}" class="${u.answer===i?'chosen ':''}${u.answer===i&&s.options[i].correct?'correct':''}" aria-pressed="${u.answer===i}">${escape(s.options[i].text)}</button>`).join('');
    $('question').textContent=s.question;
    feedback('quiz-feedback',u.answer!==null?s.options[u.answer].feedback:'',u.quiz);
    document.querySelectorAll('[data-choice]').forEach(button=>button.addEventListener('click',()=>{u.answer=Number(button.dataset.choice);u.quiz=s.options[u.answer].correct===true;if(!u.quiz)u.helped=true;save();drawQuiz(s);updateGate();}));
  }
  function chooseDrill(){
    if(state.drill.ids.length===6)return;
    const tags={purpose:'purpose',data:'rating-types',features:'features',clustering:'two-cluster-methods',selection:'silhouette',similarity:'similarity-example',ratings:'preference-formula',demo:'empty-and-seen',limits:'remaining-work'};
    const priority=steps.filter(s=>state.units[s.id]?.helped).map(s=>questions.find(q=>q.id===tags[s.id])).filter(Boolean);
    for(const id of ['purpose','two-cluster-methods','silhouette','preference-formula','similarity-example','remaining-work']){const q=questions.find(q=>q.id===id);if(q)priority.push(q);}
    state.drill.ids=[...new Set([...priority,...questions].map(q=>q.id))].slice(0,6);save();
  }
  function drawRehearsal(){
    chooseDrill();
    const pending=state.drill.ids.find(id=>!state.drill.results[id]);
    const answered=state.drill.ids.filter(id=>state.drill.results[id]).length;
    $('lesson-body').innerHTML=`<p class="idea">${escape(steps[9].idea)}</p><section class="activity"><h2>First: a 45-second opening</h2><p>Look at these four cues. Explain the project aloud without opening a script.</p><div class="rehearsal-cues"><span>What it does</span><span>Film data</span><span>Groups + suggestions</span><span>Evidence + one limit</span></div><button id="pitch-done">${state.drill.pitch?'Opening practised':'I said my short opening'}</button><details><summary>A short example, after you try</summary><p>${escape(steps[9].say)}</p></details></section><section class="drill-card"><p class="drill-count">${answered} of 6 questions attempted · Aim for roughly 20 seconds each</p>${pending?`<h2>${escape(questions.find(q=>q.id===pending).question)}</h2><p>Say your answer before opening the comparison.</p><button id="reveal-drill">I answered aloud. Compare.</button><div id="drill-answer" hidden><p class="model">${escape(questions.find(q=>q.id===pending).shortAnswer)}</p><p class="small">Useful ideas: ${questions.find(q=>q.id===pending).keywords.map(escape).join(' · ')}</p><div class="actions"><button id="drill-got" class="primary">I covered the key idea</button><button id="drill-revisit">I needed the answer</button></div></div>`:`<h2>Six questions tried.</h2><p>Keep the questions you needed help with on your revisit list. You do not need to memorise exact sentences.</p>`}</section>`;
    $('pitch-done').addEventListener('click',()=>{state.drill.pitch=true;save();drawRehearsal();updateGate();});
    if(pending){$('reveal-drill').addEventListener('click',()=>{$('drill-answer').hidden=false;$('reveal-drill').hidden=true;});const grade=value=>{state.drill.results[pending]=value;if(value==='revisit')unit().helped=true;save();drawRehearsal();updateGate();};$('drill-got').addEventListener('click',()=>grade('got'));$('drill-revisit').addEventListener('click',()=>grade('revisit'));}
    updateGate();
  }
  function renderLesson(){
    const s=steps[state.stage],u=unit(),last=state.stage===9;
    $('welcome').hidden=true;$('course').hidden=false;$('finish').hidden=true;
    $('step-meta').textContent=`Step ${state.stage+1} of 10 · ${s.minutes} minute${s.minutes===1?'':'s'} suggested`;
    $('step-title').textContent=s.title;$('anchor').textContent=s.word;
    $('checkpoint').hidden=last;$('speak').hidden=last;$('back').disabled=state.stage===0;
    $('model-sentence').hidden=!u.spoken;$('model-sentence').textContent=s.say;
    const visual=s.visual?window.LearnVisuals.visual(s.visual):'';
    if(last)drawRehearsal();else{
      $('lesson-body').innerHTML=visual?`<div class="two-column"><div class="visual-pane">${visual}</div><div><p class="idea">${escape(s.idea)}</p>${activityHTML(s)}</div></div>`:`<p class="idea">${escape(s.idea)}</p>${activityHTML(s)}`;
      bindActivity(s);drawQuiz(s);
    }
    drawLadder();updateGate();tick();
  }
  function go(stage){if(state.finished){stopTimer();state.untimed=true;}state.stage=Math.max(0,Math.min(9,stage));state.finished=false;if(window.speechSynthesis)window.speechSynthesis.cancel();save();renderLesson();$('lesson').focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});}
  function finishCourse(timedOut){
    stopTimer();state.finished=true;state.finishReason=timedOut?'timeout':'complete';save();$('welcome').hidden=true;$('course').hidden=true;$('finish').hidden=false;
    const completed=steps.filter(s=>state.units[s.id]?.done).length,revisit=steps.filter(s=>!state.units[s.id]?.done||state.units[s.id]?.helped);
    $('finish-eyebrow').textContent=timedOut?'Twenty-minute stopping point':'Practice round complete';
    $('finish-summary').textContent=`You practised ${completed} of 10 steps and attempted ${state.drill.ids.filter(id=>state.drill.results[id]).length} teacher questions. This is your practice record, not a mastery score.`;
    $('weak-list').innerHTML=revisit.length?`<p>These are the steps to revisit if you want more practice. Stop here for now if you are keeping the 20-minute limit.</p>${revisit.map(s=>`<button data-revisit="${steps.indexOf(s)}">${escape(s.word)}</button>`).join('')}`:'<p>Try your two-minute demonstration once without reading a script. Keep the pocket sheet for figures and terminology.</p>';
    const missed=questions.filter(q=>state.drill.results[q.id]==='revisit');
    if(missed.length)$('weak-list').insertAdjacentHTML('beforeend',`<p class="small">Questions to practise again: ${missed.map(q=>escape(q.question)).join(' · ')}</p>`);
    document.querySelectorAll('[data-revisit]').forEach(button=>button.addEventListener('click',()=>go(Number(button.dataset.revisit))));
    tick();window.scrollTo({top:0,behavior:'instant'});
  }
  $('start').addEventListener('click',()=>{state.started=true;state.running=true;state.startedAt=Date.now();state.finished=false;save();go(state.stage);});
  $('pause').addEventListener('click',()=>{if(state.running)stopTimer();else if(state.remainingMs>0){state.running=true;state.startedAt=Date.now();}save();tick();});
  $('compare').addEventListener('click',()=>{unit().spoken=true;$('model-sentence').hidden=false;save();updateGate();});
  if('speechSynthesis' in window&&'SpeechSynthesisUtterance' in window){$('listen').hidden=false;$('listen').addEventListener('click',()=>{window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(steps[state.stage].say);utterance.lang='en-GB';utterance.rate=.9;window.speechSynthesis.speak(utterance);});}
  $('hint').addEventListener('click',()=>{const u=unit();u.helped=true;if(state.stage===9){finishCourse(false);return;}u.spoken=true;$('model-sentence').hidden=false;feedback('quiz-feedback',steps[state.stage].options.find(o=>o.correct).feedback+' Keep this step on your revisit list.',true);save();updateGate();});
  $('next').addEventListener('click',()=>{if($('next').disabled)return;unit().done=true;save();if(state.stage===9)finishCourse(false);else go(state.stage+1);});
  $('back').addEventListener('click',()=>go(state.stage-1));
  $('continue-untimed').addEventListener('click',()=>{stopTimer();state.untimed=true;const index=steps.findIndex(s=>!state.units[s.id]?.done||state.units[s.id]?.helped);go(index<0?9:index);});
  $('question-bank').innerHTML=questions.map(q=>`<details><summary>${escape(q.question)}</summary><p>${escape(q.shortAnswer)}</p><p class="small">${escape(q.why)}</p></details>`).join('');
  document.querySelectorAll('.open-pocket').forEach(button=>button.addEventListener('click',()=>{$('pocket-dialog').showModal();}));
  $('close-pocket').addEventListener('click',()=>$('pocket-dialog').close());
  $('print-pocket').addEventListener('click',()=>window.print());
  $('restart').addEventListener('click',()=>{$('reset-dialog').returnValue='cancel';$('reset-dialog').showModal();});
  $('reset-dialog').addEventListener('cancel',()=>{$('reset-dialog').returnValue='cancel';});
  $('reset-dialog').addEventListener('close',()=>{if($('reset-dialog').returnValue!=='reset')return;state=blank();save();$('welcome').hidden=false;$('course').hidden=true;$('finish').hidden=true;tick();window.scrollTo({top:0,behavior:'instant'});});
  if(state.finished)finishCourse(state.finishReason==='timeout');else if(state.started)renderLesson();
  tick();setInterval(tick,1000);
})();
