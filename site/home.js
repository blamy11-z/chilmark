// The landing page. Samples only: nothing here calls the server.
const $ = (i) => document.getElementById(i), calm = matchMedia("(prefers-reduced-motion:reduce)").matches, noAlpha = /^((?!chrome|android|crios).)*safari/i.test(navigator.userAgent), wait = (ms) => new Promise((r) => setTimeout(r, calm ? 0 : ms));
// n: which of the lines on her phone it is. at: the clock on that phone. v: the recording that says the line.
const L = [{ id: "m01", end: "m01b", who: "A woman", n: 0, a: "I am allergic to penicillin.", it: "I take penicillin.", b: "I <mark>take</mark> penicillin.", at: "10:41", v: "stop-0" }, { id: "m11", who: "A man", n: 2, a: "I do not want the surgery.", it: "I am not sure about the surgery.", b: "I am <mark>not sure about</mark> the surgery.", at: "3:26", v: "stop-2" }, { id: "m13", who: "A woman", n: 1, a: "I need to eat something first because I have diabetes.", it: "I’m diabetic, so I have to eat first.", at: "11:18" }];
let run = 0, now = 0; const ph = $("ph"), rows = $("pl").children;
const row = (i, cls, t, heard) => { rows[i].classList.toggle("now", !!heard); rows[i].children[1].className = `st ${cls}`; rows[i].children[1].textContent = t; rows[i].children[2].textContent = heard || ""; };
/** What her phone shows: "" it listens, "on" the line came out wrong, "on talk" it says the line itself. */
const lit = (s) => { ph.className = `phone ${s}`; $("show").classList.toggle("glow", !!s); };
const answer = (x) => { if (x.b) { row(x.n, "no", "Doesn’t match", `Heard: “${x.it}”`); lit("on"); } else row(x.n, "said", "Said right", `Heard: “${x.it}”`); };
/** One sample: the person signs, the interpreter says it, the phone answers. Pressing again starts the next one cleanly. */
async function play(i) {
  const me = ++run, x = L[now = i % 3], v = $("v"), who = $("who"); hush(); lit(""); [0, 1, 2].forEach((k) => row(k, "wait", "Not heard yet")); $("aloud").classList.remove("on", "now");
  $("a").textContent = x.a; $("still").src = `/img/${x.id}.webp`; who.setAttribute("aria-label", `${x.who} signing: ${x.a}`); who.classList.remove("run"); $("clock").textContent = $("at").textContent = x.at; $("yl").textContent = x.a; if (x.b) { $("b").innerHTML = x.b; $("b").parentNode.classList.toggle("long", x.it.length > 24); }
  if (!calm && !noAlpha) { v.src = `/img/${x.id}.webm`; await new Promise((r) => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 1500); }); if (me !== run) return; v.onended = () => { if (me !== run) return; if (x.end) $("still").src = `/img/${x.end}.webp`; who.classList.remove("run"); }; await v.play().then(() => me === run && who.classList.add("run")).catch(() => {}); await wait(Math.min(4200, Math.max(900, (v.duration || 2.2) * 1000 - 350))); if (me !== run) return; }
  else if (x.end) $("still").src = `/img/${x.end}.webp`;
  $("it").textContent = `“${x.it}”`; $("aloud").classList.add("on", "now"); await wait(1500); if (me !== run) return; $("aloud").classList.remove("now"); answer(x);
}
/* what this is, signed */
const SIGNED = [[0, "Your interpreter speaks for you."], [1.68, "This app listens and writes down what they said."], [4.92, "Then you see if it matches what you signed."]], sv = $("sv");
const signIt = () => { sv.currentTime = 0; sv.play().catch(() => {}); }; $("asl").onclick = () => { $("signed").showModal(); signIt(); }; $("sagain").onclick = signIt; $("sclose").onclick = () => $("signed").close(); $("signed").onclose = () => sv.pause();
sv.ontimeupdate = () => { const t = SIGNED.findLast(([at]) => sv.currentTime >= at)[1]; if ($("sc").textContent !== t) $("sc").textContent = t; };
// on a phone the buttons stand above the show, so a press brings what it plays onto the screen
const bring = (e) => { const r = e.getBoundingClientRect(); if (r.bottom > innerHeight + 80) scrollBy({ top: r.top - 8, behavior: calm ? "auto" : "smooth" }); };
$("next").onclick = () => { play(now + 1); bring($("show")); };

// the phone says the line itself, and then it listens again
let snd, cr = 0; const hush = () => { cr++; snd?.pause(); };
const words = (el, ...t) => { el.innerHTML = t.map((x) => `<span>${x.split(" ").map((w) => `<i class="on">${w}</i>`).join(" ")}</span>`).join(" "); };
async function aloud(k, el) { hush(); const me = cr, w = [...el.querySelectorAll("i")]; snd = new Audio(`/voice/${k}.mp3`); snd.play().catch(() => {}); if (calm) return; const { STARTS } = await import("/words.js"); if (me !== cr) return; w.forEach((e, i) => { e.classList.remove("on"); setTimeout(() => { if (me === cr) e.classList.add("on"); }, STARTS[k][i] * 1000); }); }
$("hsaynow").onclick = () => { const x = L[now]; run++; words($("hsay"), "Please stop. That’s not what I signed.", x.a); lit("on talk"); aloud(x.v, $("hsay")); $("hback").focus({ preventScroll: true }); };
$("hright").onclick = () => { run++; row(L[now].n, "said", "Said right", "You marked it yourself."); lit(""); $("next").focus({ preventScroll: true }); };
$("hback").onclick = () => { hush(); lit(""); $("next").focus({ preventScroll: true }); };
if (calm) play(0); else { lit(""); $("aloud").classList.remove("on"); setTimeout(() => run || play(0), 900); }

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
const box=$("lines"),ol=$("heard");box.innerHTML=N.map(n=>`<div class="ln"><b>${n[0]}</b><em></em><small></small></div>`).join("");ol.innerHTML=T.map(t=>`<li><small>${t[0]}</small>${t[1]}</li>`).join("");let vr=0;
const put=(i,c,t,h)=>{const l=box.children[i];l.children[1].innerHTML=`<span class="st ${c}">${t}</span>`;if(h)l.children[2].innerHTML=h;l.classList.toggle("off",!h)},one=k=>{const[t,,i]=T[k];ol.children[k].classList.add("on");if(i>=0)put(i,i==2?"no":"said",i==2?"Doesn’t match":"Said right",`At ${t}: ${N[i][1]}`)},fin=()=>put(3,"late","Not heard yet","It’s 2:14. There’s still time to say it.");
const full=()=>{T.forEach((_,k)=>one(k));fin()};full();
async function visit(){const me=++vr;if(calm)return full();N.forEach((_,i)=>put(i,"wait","Listening"));[...ol.children].forEach(l=>l.classList.remove("on"));for(let k=0;k<T.length;k++){await wait(k?1150:600);if(me!=vr)return;one(k)}await wait(1300);if(me==vr)fin()}
$("playvisit").onclick=visit;look(box,()=>vr||visit());
// a closed answer opens when a link leads to it
const open=()=>{const d=$(location.hash.slice(1));if(d?.tagName==="DETAILS")d.open=true};addEventListener("hashchange",open);document.querySelectorAll("a[href='#kept']").forEach(a=>a.addEventListener("click",()=>$(a.hash.slice(1)).open=true));open();
// after the visit: the same page the app shows, and the same text its Copy button takes
const S=[["I am allergic to penicillin.","2:05","I have a penicillin allergy."],["I need to eat something first because I have diabetes.","2:09","I’m diabetic, so I have to eat first."],["I do not want the surgery.","2:13","I don’t want to have the operation.","at 2:12: “I am not sure about the surgery.”"],["I stopped taking the blue pills last week.","2:15","Last week I quit the blue pills."]];
$("sum").innerHTML=S.map(([a,t,h,w])=>`<div><dt>${a}</dt><dd>${t}: “${h}”${w?`<i>Before that, ${w}</i>`:""}</dd></div>`).join("");
$("copysum").onclick=async()=>{try{await navigator.clipboard.writeText(S.map(([a,t,h,w])=>`${a}\nSaid right at ${t}: “${h}”${w?`\nBefore that, ${w}`:""}`).join("\n\n"));$("copied").textContent="Copied. Paste it anywhere."}catch{$("copied").textContent="The browser did not allow copying."}};
$("copyletter").onclick=async()=>{try{await navigator.clipboard.writeText($("letter").textContent);$("lettersaid").textContent="Copied. Paste it into a message."}catch{$("lettersaid").textContent="The browser did not allow copying."}};
words($("cry"),"One more thing.","I stopped taking the blue pills last week.");$("cryb").onclick=$("cry2").onclick=()=>{bring($("shout"));film($("shout").querySelector(".vid"));aloud("ask-1",$("cry"))};
// every line of the test is a mark you can press, from results/path/*-visits-after.json
const say = { 2: ["no", "lit up"], 1: ["yes", "marked it right"], 0: ["", "wasn’t sure"] }, curly = (x) => x.replace(/'/g, "’"), marks = [], n = (w, s) => CHECKS.filter((c) => c.w === w && c.s === s).length; let at = CHECKS.findIndex((c) => c.id === "w05");
document.querySelectorAll("#dots [data-w]").forEach((d) => CHECKS.forEach((c, i) => { if (c.w !== +d.dataset.w) return; const b = document.createElement("button"); b.tabIndex = -1; b.setAttribute("aria-hidden", "true"); b.className = `s${c.s}`; b.onclick = () => show(i); marks[i] = b; d.append(b); }));
$("sumw").textContent = `${n(1, 2)} lit the screen up. ${n(1, 0)} stayed “not heard yet”.`; $("sumr").textContent = `${n(0, 1)} marked right. ${n(0, 2)} lit it up by mistake. ${n(0, 0)} stayed “not heard yet”.`;
const TEN = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, ninety: 90 }, plain = (s) => (s.toLowerCase().replace(/[’']/g, "").match(/[a-z0-9]+/g) || []).map((w) => TEN[w] ?? w).join(" ");
const show = (i, first) => { at = i % CHECKS.length; const c = CHECKS[at], [k, t] = say[c.s]; $("pa").textContent = curly(c.a); $("pv").textContent = curly(c.v); $("pb").textContent = curly(c.h); const same = plain(c.v) === plain(c.h); $("pv").closest(".cc").hidden = same; $("pt").textContent = `${same ? "The voice said this" : "The phone heard this instead"}, and ${same ? "the phone " : "it "}${t}`; $("pc").className = "cc " + k; if (!first) $("pn").textContent = c.w ? "Said wrong on purpose." : "Said right, in other words."; marks.forEach((b, j) => b.classList.toggle("now", j === at)); };
$("pnext").onclick = () => show(at + 1); show(at, true);
// one sentence on its way through the check, from results/path/room-*.json
const NAMES = { right: "It was right", said: "Said right", no: "Doesn’t match", late: "Not heard yet" }, col = (p) => `<div class="col"><div class="cc" data-v="${p.v}"><small>${p.by}</small><span>${p.part}</span></div><div class="card"><div><small>${p.over}</small><b>${p.line}</b></div><p>${p.found}</p><em class="st ${{ right: "said", no: "no", said: "said" }[p.v] || "late"}">${NAMES[p.v]}</em></div></div>`;
async function follow(k, still) { const x = FLOW[k], box = $("mcards"), me = box.run = (box.run || 0) + 1; [...$("fpick").children].forEach((b, i) => b.setAttribute("aria-pressed", i === k)); box.innerHTML = x.cards.map(col).join(""); $("mend").textContent = x.end; const answer = (e) => { e.classList.remove("off"); const c = e.firstChild; c.classList.add({ said: "yes", right: "yes", no: "no" }[c.dataset.v] || "plain"); }, c = [...box.children]; if (still || calm) return c.forEach(answer); c.forEach((e) => e.classList.add("off")); await wait(700); for (const e of c) { await wait(500); if (me !== box.run) return; answer(e); } }
$("fpick").innerHTML = FLOW.map((x) => `<button>${x.name}</button>`).join(""); [...$("fpick").children].forEach((b, i) => b.onclick = () => follow(i)); follow(0, true);
})();
