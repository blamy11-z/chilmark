// The landing page. Samples only: nothing here calls the server.
const $ = (i) => document.getElementById(i), calm = matchMedia("(prefers-reduced-motion:reduce)").matches, noAlpha = /^((?!chrome|android|crios).)*safari/i.test(navigator.userAgent), wait = (ms) => new Promise((r) => setTimeout(r, calm ? 0 : ms));
const L = [{ id: "m01", who: "A woman", a: "I am allergic to penicillin.", b: "I <b>take</b> penicillin.", ok: 0 }, { id: "m11", who: "A man", a: "I do not want the surgery.", b: "I am <b>not sure about</b> the surgery.", ok: 0 }, { id: "m13", who: "A woman", a: "I need to eat something first because I have diabetes.", b: "I’m diabetic, so I have to eat first.", ok: 1 }];
let run = 0, now = 0;
/** One sample: the person signs, then both captions come. Pressing again starts the next one cleanly. */
async function play(i) {
  const me = ++run, x = L[now = i % 3], v = $("v"), who = $("who"), ca = $("ca"), cb = $("cb");
  ca.classList.add("off"); cb.classList.add("off"); lift(); $("still").src = `/img/${x.id}.webp`; who.setAttribute("aria-label", `${x.who} signing: ${x.a}`); who.classList.remove("run");
  if (!calm && !noAlpha) { v.src = `/img/${x.id}.webm`; await new Promise((r) => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 1500); }); if (me !== run) return; await v.play().then(() => me === run && who.classList.add("run")).catch(() => {}); await wait(Math.min(5000, Math.max(1000, (v.duration || 2.2) * 1000))); if (me !== run) return; }
  $("a").textContent = x.a; $("bt").textContent = x.ok ? "Your interpreter said it right" : "Your interpreter said"; $("b").innerHTML = x.b; const as = "cc " + (x.ok ? "yes" : "no"); cb.className = as + " off"; ca.parentNode.classList.toggle("long", x.a.length > 40); ca.classList.remove("off"); lift(); await wait(700); if (me === run) cb.className = as;
}
/** On a phone the captions come up under the signer, who steps back by as much. Hands are never covered. */
const small = matchMedia("(max-width:599px)"), lift = () => { const w = $("who"), c = $("ca").parentNode, h = w.offsetHeight, s = c.offsetHeight; w.style.transform = small.matches && !$("ca").classList.contains("off") ? `translateY(${-s}px) scale(${Math.max(.36, (h - s) / h).toFixed(3)})` : ""; };
lift(); addEventListener("resize", lift); document.fonts?.ready.then(lift);
/* what this is, signed */
const SIGNED = [[0, "Your interpreter speaks for you."], [2.67, "This app listens and writes down what they said."], [6.6, "You see if it matches what you signed."]], sv = $("sv");
const signIt = () => { sv.currentTime = 0; sv.play().catch(() => {}); }; $("asl").onclick = () => { $("signed").showModal(); signIt(); }; $("sagain").onclick = signIt; $("sclose").onclick = () => $("signed").close(); $("signed").onclose = () => sv.pause();
sv.ontimeupdate = () => { const t = SIGNED.findLast(([at]) => sv.currentTime >= at)[1]; if ($("sc").textContent !== t) $("sc").textContent = t; };
$("next").onclick = () => play(now + 1); if (!calm) setTimeout(() => run || play(0), 1200);

/* below the first screen */
(()=>{const look=(el,f)=>{const o=new IntersectionObserver(([e])=>{if(e.isIntersecting){o.disconnect();f()}},{threshold:.45});o.observe(el)};
const film=el=>{const v=el.querySelector("video");if(calm||noAlpha)return Promise.resolve();if(!v.src)v.src=`/img/${el.dataset.v}.webm`;v.currentTime=0;if(el.dataset.v==="last")v.onended=()=>el.classList.remove("run");return v.play().then(()=>el.classList.add("run")).catch(()=>{})};
const V=[...document.querySelectorAll(".vid")];V.forEach(v=>look(v,()=>film(v)));
// at home: the first reading is a real one, "the blue one"; the word is fixed by hand
const line=$("line"),save=$("save"),hint=$("hint"),W=["I","stopped","taking","the","blue","one","last","week."];let st=0;
const fix=()=>{st=1;hint.textContent="“One” is now “pills”. Is the line right?";save.disabled=false;draw()};
const draw=()=>{line.innerHTML="";W.forEach((w,i)=>{const b=document.createElement("button");b.textContent=i==5&&st?"pills":w;if(i==5)b.className=st?"ok":"bad";b.onclick=()=>{if(st==2)return;if(i==5&&!st){fix();save.focus({preventScroll:true})}else if(!st)hint.textContent=`“${w}” was right. Look at “one”.`};if(i==5&&st){const s=document.createElement("s");s.textContent="one";line.append(s," ")}line.append(b," ")})};
save.onclick=()=>{if(st==1){st=2;save.textContent="Saved. Start over?";hint.textContent="That was the last of her four lines for Tuesday.";draw()}else if(st==2){st=0;save.textContent="Yes, that’s my line";save.disabled=true;hint.textContent="Press the word that’s wrong.";draw();film($("booth").querySelector(".vid"))}};draw();if(!calm)look($("booth"),async()=>{await wait(3200);if(!st&&!line.contains(document.activeElement))fix()});
// in the room
const N=[["I am allergic to penicillin.","I have a penicillin allergy."],["I need to eat something first because I have diabetes.","I’m diabetic, so I have to eat first."],["I do not want the surgery.","I am <mark>not sure about</mark> the surgery."],["I stopped taking the blue pills last week.",null]];
const T=[["2:03","Nice to meet you, doctor.",-1],["2:05","I have a penicillin allergy.",0],["2:09","I’m diabetic, so I have to eat first.",1],["2:12","I am not sure about the surgery.",2]];
const box=$("lines"),ol=$("heard");box.innerHTML=N.map(n=>`<div class="ln"><b>${n[0]}</b><em></em><small></small></div>`).join("");ol.innerHTML=T.map(t=>`<li><small>${t[0]}</small>${t[1]}</li>`).reverse().join("");let vr=0,cr=0,snd;
const ph=$("phone"),put=(i,c,t,h)=>{const l=box.children[i];l.className="ln "+c;l.children[1].textContent=t;l.children[2].innerHTML=h||""},one=k=>{const[t,,i]=T[k];[...ol.children].forEach((l,j)=>l.classList.toggle("on",T.length-1-j<=k));if(i>=0)put(i,i==2?"no":"said",i==2?"Doesn’t match":"Said right",`At ${t}: ${N[i][1]}`);if(i==2)ph.classList.add("hit")},fin=()=>{put(3,"late","Not heard yet","It’s 2:14. There’s still time to say it.");[...ol.children].forEach(l=>l.classList.add("on"))};
const full=()=>{T.forEach((_,k)=>one(k));fin()};full();
async function visit(){const me=++vr;if(calm)return full();ph.classList.remove("hit","talk");cr++;snd?.pause();N.forEach((_,i)=>put(i,"","Listening"));[...ol.children].forEach(l=>l.classList.remove("on"));for(let k=0;k<T.length;k++){await wait(k?1150:600);if(me!=vr)return;one(k)}await wait(1300);if(me==vr)fin()}
$("playvisit").onclick=visit;look(box,()=>vr||visit());$("saynow").onclick=()=>{ph.classList.add("talk");$("saynow").textContent="Play it again";aloud("stop-2",$("saying"))};
// a closed answer opens when a link leads to it
const open=()=>{const d=$(location.hash.slice(1));if(d?.tagName==="DETAILS")d.open=true};addEventListener("hashchange",open);document.querySelectorAll("a[href='#kept'],a[href='#limits']").forEach(a=>a.addEventListener("click",()=>$(a.hash.slice(1)).open=true));open();
// after the visit: the same page the app shows, and the same text its Copy button takes
const S=[["I am allergic to penicillin.","2:05","I have a penicillin allergy."],["I need to eat something first because I have diabetes.","2:09","I’m diabetic, so I have to eat first."],["I do not want the surgery.","2:13","I don’t want to have the operation.","at 2:12: “I am not sure about the surgery.”"],["I stopped taking the blue pills last week.","2:15","Last week I quit the blue pills."]];
$("sum").innerHTML=S.map(([a,t,h,w])=>`<div><dt>${a}</dt><dd>${t}: “${h}”${w?`<i>Before that, ${w}</i>`:""}</dd></div>`).join("");
$("copysum").onclick=async()=>{try{await navigator.clipboard.writeText(S.map(([a,t,h,w])=>`${a}\nSaid right at ${t}: “${h}”${w?`\nBefore that, ${w}`:""}`).join("\n\n"));$("copied").textContent="Copied. Paste it anywhere."}catch{$("copied").textContent="The browser did not allow copying."}};
$("copyletter").onclick=async()=>{try{await navigator.clipboard.writeText($("letter").textContent);$("lettersaid").textContent="Copied. Paste it into a message."}catch{$("lettersaid").textContent="The browser did not allow copying."}};
// the phone speaks: it stops everyone in the dark block, and asks for the skipped line in the red card
const words=(el,...t)=>{el.innerHTML=t.map(x=>`<span>${x.split(" ").map(w=>`<i class="on">${w}</i>`).join(" ")}</span>`).join(" ")};
async function aloud(k,el){const me=++cr,w=[...el.querySelectorAll("i")];snd?.pause();snd=new Audio(`/voice/${k}.mp3`);snd.play().catch(()=>{});if(calm)return;const{STARTS}=await import("/words.js");if(me!=cr)return;w.forEach((e,i)=>{e.classList.remove("on");setTimeout(()=>{if(me==cr)e.classList.add("on")},STARTS[k][i]*1000)})}
words($("saying"),"Please stop. That’s not what I signed.","I do not want the surgery.");words($("cry"),"One more thing.","I stopped taking the blue pills last week.");$("cryb").onclick=()=>{$("saying").querySelectorAll("i").forEach(e=>e.classList.add("on"));film($("shout").querySelector(".vid"));aloud("ask-1",$("cry"))};
// one checked line at a time, from results/path/*-visits.json
const say = { 2: ["no", "Said, and marked as different"], 1: ["yes", "Said, and marked as right"], 0: ["", "Said, and left as “not heard yet”"] }, at = { 1: 0, 0: 0 }; let w = 1;
const list = (k) => CHECKS.filter((c) => c.w === k), show = () => { const all = list(w), c = all[at[w] % all.length], [k, t] = say[c.s]; const curly = (x) => x.replace(/'/g, "’"); $("pa").textContent = curly(c.a); $("pb").textContent = curly(c.h); $("pt").textContent = t; $("pc").className = "cc " + k; $("pn").textContent = `Line ${at[w] % all.length + 1} of 40, ${w ? "said wrong on purpose" : "said right, in other words"}. The words are what the phone heard.`; document.querySelectorAll(".seg button").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.w === w)); };
at[1] = list(1).findIndex((c) => c.id === "w05"); document.querySelectorAll(".seg button").forEach((b) => b.onclick = () => { w = +b.dataset.w; show(); }); $("pnext").onclick = () => { at[w]++; show(); }; show();
// one sentence on its way through the check, from results/path/room-*.json
let fr = 0; const NAMES = { right: "It was right", said: "Said right", no: "Doesn’t match", late: "Not heard yet" }, col = (p) => `<div class="col"><div class="cc" data-v="${p.v}"><small>${p.by}</small><span>${p.part}</span></div><div class="card"><div><small>${p.over}</small><b>${p.line}</b></div><p>${p.found}</p><em class="${p.v}">${NAMES[p.v]}</em></div></div>`;
async function follow(k, still) { const me = ++fr, x = FLOW[k], box = $("fcards"); [...$("fpick").children].forEach((b, i) => b.setAttribute("aria-pressed", i === k)); box.innerHTML = x.cards.map(col).join(""); $("fend").textContent = x.end; const answer = (e) => { e.classList.remove("off"); const c = e.firstChild; c.classList.add({ said: "yes", right: "yes", no: "no" }[c.dataset.v] || "plain"); }, c = [...box.children]; if (still || calm) return c.forEach(answer); c.forEach((e) => e.classList.add("off")); await wait(700); for (const e of c) { await wait(500); if (me !== fr) return; answer(e); } }
$("fpick").innerHTML = FLOW.map((x) => `<button>${x.name}</button>`).join(""); [...$("fpick").children].forEach((b, i) => b.onclick = () => follow(i)); follow(0, true); look($("fcards"), () => fr === 1 && follow(0));
})();
