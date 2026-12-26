// The landing page. Samples only: nothing here calls the server.
const $ = (i) => document.getElementById(i), calm = matchMedia("(prefers-reduced-motion:reduce)").matches, noAlpha = /^((?!chrome|android|crios).)*safari/i.test(navigator.userAgent), wait = (ms) => new Promise((r) => setTimeout(r, calm ? 0 : ms));
const look = (el, f, threshold = 0.45) => { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); f(); } }, { threshold }); o.observe(el); };

/* threads. One that arrives runs from word to word. One that does not frays and stops: the word at its end never got a partner */
const WHITE = "238,241,234", LOST = "255,138,76", rnd = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5; return x - Math.floor(x); };
function weaver(host) {
  const c = host.querySelector("canvas"), g = c.getContext("2d"); let list = [], raf = 0, t0 = 0, W = 0, H = 0, z = 1, R, hot = null, n = 0;
  const draw = (now) => {
    const t = calm ? 1e6 : now - t0; g.clearRect(0, 0, W, H); let live = false;
    for (const h of list) {
      let p = Math.max(0, Math.min(1, (t - h.st) / 900)); if (p < 1) live = true; if (!p) continue; p = 1 - (1 - p) ** 3;
      const N = 30, m = hot ? (h.key.split(" ").includes(hot) ? 1.25 : 0.16) : 1; let px = h.x0, py = h.y0;
      for (let i = 1; i <= N * p; i++) {
        const u = i / N, e = u * u * (3 - 2 * u), x = h.x0 + (h.x1 - h.x0) * (h.flat ? u : e), y = h.y0 + (h.y1 - h.y0) * (h.flat ? e : u);
        g.strokeStyle = `rgba(${h.col},${Math.min(1, m * (h.fade ? h.o * 1.1 * (1 - u) ** 1.1 : h.o * (0.42 + 0.58 * (Math.abs(u - 0.5) * 2) ** 1.3)))})`; g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); px = x; py = y;
      }
    }
    if (live) raf = requestAnimationFrame(draw);
  }, paint = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
  return {
    /** Measure the host again and forget the old threads. */
    size() { const d = Math.min(devicePixelRatio || 1, 2); R = host.getBoundingClientRect(); z = R.width / host.offsetWidth || 1; W = host.offsetWidth; H = host.offsetHeight; c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); g.lineWidth = 1; list = []; n = 0; },
    box(el) { const r = el.getBoundingClientRect(); return { l: (r.left - R.left) / z, r: (r.right - R.left) / z, t: (r.top - R.top) / z, b: (r.bottom - R.top) / z }; },
    /** A bundle between two edges, each given as [from, to]. fade: it never arrives. flat: it runs sideways. */
    add(a, b, y0, y1, key, o = {}) {
      const count = Math.max(4, Math.round(Math.max(Math.abs(a[1] - a[0]), Math.abs(b[1] - b[0])) / (o.gap || (W < 700 ? 6 : 8))));
      for (let i = 0; i < count; i++, n++) { const u = 0.03 + (i / (count - 1)) * 0.94, w = o.fade ? (rnd(n) - 0.5) * o.fade : 0, s = o.fade ? 0.52 + rnd(n + 3) * 0.48 : 1, p = a[0] + (a[1] - a[0]) * u, q = b[0] + (b[1] - b[0]) * u + w, end = y0 + (y1 - y0) * s;
        list.push({ ...(o.flat ? { x0: y0, x1: end, y0: p, y1: q, flat: true } : { x0: p, x1: q, y0, y1: end }), key, fade: !!o.fade, col: o.lost ? LOST : WHITE, st: (o.at || 0) + rnd(n + 7) * 130, o: (0.34 + rnd(n + 1) * 0.5) * (o.dim || 1) }); }
    },
    start(delay = 0) { t0 = performance.now() + (calm ? 0 : delay); paint(); }, paint, hot(k) { hot = k; paint(); }, keys: (k) => list.filter((h) => h.key.split(" ").includes(k)).flatMap((h) => h.key.split(" ")),
  };
}
/** Two lines and the threads between them. m: which piece of the signed line went into which piece of the voiced one. A piece without a pair was lost (a), or came from nowhere (b). */
function loom(host) {
  const w = weaver(host), [A, B] = host.querySelectorAll(".row"); let T = [], cur = null;
  const at = (ms, f) => T.push(setTimeout(f, calm ? 0 : ms)), has = (s, side, i) => s.m.some((p) => p[side] === i), spans = (s, side) => s[side ? "b" : "a"].map((x, i) => `<span data-k="${side ? "b" : "a"}${i}"${has(s, side, i) ? "" : ' class="x"'}>${x}</span>`).join(" ");
  const lay = (s) => {
    w.size(); const a = [...A.querySelectorAll("span")].map(w.box), b = [...B.querySelectorAll("span")].map(w.box), y0 = a[0].b + 6, y1 = b[0].t - 4, e = (q) => [q.l, q.r];
    s.m.forEach(([i, j]) => w.add(e(a[i]), e(b[j]), y0, y1, `a${i} b${j}`, { at: j * 330 }));
    a.forEach((q, i) => has(s, 0, i) || w.add(e(q), [q.l + 14, q.r - 14], y0, y0 + (y1 - y0) * 0.62, `a${i}`, { lost: 1, fade: 46, at: 330 })); b.forEach((q, j) => has(s, 1, j) || w.add(e(q), e(q), y1, y1 - (y1 - y0) * 0.34, `b${j}`, { lost: 1, fade: 20, at: 1000 }));
  };
  addEventListener("resize", () => { if (cur) { lay(cur); w.paint(); } });
  return (s, done) => {
    T.forEach(clearTimeout); T = []; cur = s; host.classList.remove("hot"); w.hot(null); A.innerHTML = "<small>You signed</small>" + spans(s, 0); B.innerHTML = spans(s, 1) + "<small>Your interpreter said</small>"; for (const r of [A, B]) r.classList.toggle("long", !!s.long);
    // the resting place is measured, not the place it slides in from
    B.classList.add("rest"); lay(s); B.classList.remove("rest"); w.start(350);
    B.querySelectorAll("span").forEach((e, j) => at(950 + j * 330, () => e.classList.add("on"))); A.querySelectorAll(".x").forEach((e) => at(900, () => e.classList.add("off"))); at(1300 + s.b.length * 330, () => done?.());
    // point at a word, and only its own threads stay
    const all = [...host.querySelectorAll(".row span")], off = () => { host.classList.remove("hot"); w.hot(null); }; all.forEach((e) => { e.onpointerenter = () => { const k = w.keys(e.dataset.k); all.forEach((o) => o.classList.toggle("me", k.includes(o.dataset.k))); host.classList.add("hot"); w.hot(e.dataset.k); }; e.onpointerleave = off; });
  };
}
const fonts = document.fonts.load('400 40px "Source Serif"').catch(() => {}), SAMPLES = [
  { a: ["I", "am", "allergic to", "penicillin."], b: ["I", "have a", "penicillin", "allergy."], m: [[0, 0], [1, 1], [2, 3], [3, 2]], v: "Said right.", n: "Other words, same meaning." },
  { a: ["I", "am allergic to", "penicillin."], b: ["I", "take", "penicillin."], m: [[0, 0], [2, 2]], v: "Doesn’t match.", n: "Nobody in the room heard “allergic”.", no: 1 },
  { a: ["I", "had surgery", "on my heart", "two years ago."], b: ["I", "had surgery", "two years ago."], m: [[0, 0], [1, 1], [3, 2]], v: "Doesn’t match.", n: "The doctor never heard “heart”.", long: 1, no: 1 }];
{ const run = loom($("loom")), tabs = [...$("story").children], v = $("verdict"); let next;
  const go = (k, auto) => { clearTimeout(next); const s = SAMPLES[k]; tabs.forEach((b, i) => { b.setAttribute("aria-pressed", i === k); b.classList.toggle("play", !!auto && i === k); }); v.className = "verdict" + (s.no ? " no" : ""); v.innerHTML = `<i></i><span><b>${s.v}</b> ${s.n}</span>`; run(s, () => v.classList.add("on")); if (auto) next = setTimeout(() => go(1), 5200); };
  tabs.forEach((b, i) => b.onclick = () => { v.setAttribute("role", "status"); go(i); }); fonts.then(() => calm ? go(1) : setTimeout(() => go(0, true), 450)); }
fonts.then(() => { const s = { a: ["I", "do not want", "the surgery."], b: ["I", "don’t want to have", "the operation."], m: [[0, 0], [1, 1], [2, 2]] }, run = loom($("loom2")); run(s); if (!calm) look($("loom2"), () => run(s)); });

/* what this is, signed */
const SIGNED = [[0, "Your interpreter speaks for you."], [1.68, "This app listens and writes down what they said."], [4.92, "Then you see if it matches what you signed."]], sv = $("sv");
const signIt = () => { sv.currentTime = 0; sv.play().catch(() => {}); }; $("asl").onclick = () => { $("signed").showModal(); signIt(); }; $("sagain").onclick = signIt; $("sclose").onclick = () => $("signed").close(); $("signed").onclose = () => sv.pause();
sv.ontimeupdate = () => { const t = SIGNED.findLast(([at]) => sv.currentTime >= at)[1]; if ($("sc").textContent !== t) $("sc").textContent = t; };
// on a phone the buttons stand above the show, so a press brings what it plays onto the screen
const bring = (e) => { const r = e.getBoundingClientRect(); if (r.bottom > innerHeight + 80) scrollBy({ top: r.top - 8, behavior: calm ? "auto" : "smooth" }); };

// the phone says the line itself, and then it listens again
let snd, cr = 0; const hush = () => { cr++; snd?.pause(); };
const words = (el, ...t) => { el.innerHTML = t.map((x) => `<span>${x.split(" ").map((w) => `<i class="on">${w}</i>`).join(" ")}</span>`).join(" "); };
async function aloud(k, el) { hush(); const me = cr, w = [...el.querySelectorAll("i")]; snd = new Audio(`/voice/${k}.mp3`); snd.play().catch(() => {}); if (calm) return; const { STARTS } = await import("/words.js"); if (me !== cr) return; w.forEach((e, i) => { e.classList.remove("on"); setTimeout(() => { if (me === cr) e.classList.add("on"); }, STARTS[k][i] * 1000); }); }

/* below the first screen */
const film=el=>{const v=el.querySelector("video");if(calm||noAlpha)return Promise.resolve();if(!v.src)v.src=`/img/${el.dataset.v}.webm`;v.currentTime=0;return v.play().then(()=>el.classList.add("run")).catch(()=>{})};
const V=[...document.querySelectorAll(".vid")];V.forEach(v=>look(v,()=>film(v)));
{// at home: the first reading is a real one, "the blue one"; the word is fixed by hand
const line=$("line"),save=$("save"),hint=$("hint"),W=["I","stopped","taking","the","blue","one","last","week."];let st=0;
const fix=()=>{st=1;hint.textContent="“One” is now “pills”. Is the line right?";save.disabled=false;draw()};
const draw=()=>{line.innerHTML="";W.forEach((w,i)=>{const b=document.createElement("button");b.textContent=i==5&&st?"pills":w;if(i==5)b.className=st?"ok":"bad";b.onclick=()=>{if(st==2)return;if(i==5&&!st){fix();save.focus({preventScroll:true})}else if(!st)hint.textContent=`“${w}” was right. Look at “one”.`};if(i==5&&st){const s=document.createElement("s");s.textContent="one";line.append(s," ")}line.append(b," ")})};
save.onclick=()=>{if(st==1){st=2;save.textContent="Saved. Start over?";hint.textContent="That was the last of her four lines for Tuesday.";draw()}else if(st==2){st=0;save.textContent="Yes, that’s my line";save.disabled=true;hint.textContent="Press the word that’s wrong.";draw();film(V[0])}};draw();if(!calm)look($("booth"),async()=>{await wait(3200);if(!st&&!line.contains(document.activeElement))fix()});}

/* in the room: what was heard on the left, her lines on the right, a thread for every match */
const DANA=["I am allergic to penicillin.","I need to eat something first because I have diabetes.","I do not want the surgery.","I stopped taking the blue pills last week."];
{ const HEARD=[["2:03","Nice to meet you, doctor.",-1],["2:05","I have a penicillin allergy.",0],["2:09","I’m diabetic, so I have to eat first.",1],["2:12","I am <mark>not sure about</mark> the surgery.",2]];
  const box=$("lines"),ol=$("heard"),w=weaver($("weave"));let run=0,shown=false;
  box.innerHTML=DANA.map(a=>`<li><span class="q">${a}</span><em></em><small></small></li>`).join("");ol.innerHTML=HEARD.map(([t,h,i])=>`<li class="${i<0?"":"hers"}"><small>${t}</small><span class="q"><b>${h}</b></span></li>`).join("");
  const put=(i,c,t,h="")=>{const l=box.children[i];l.children[1].innerHTML=`<span class="st ${c}">${t}</span>`;l.children[2].innerHTML=h},one=k=>{const[t,h,i]=HEARD[k];ol.children[k].classList.add("on");if(i>=0)put(i,i==2?"no":"said",i==2?"Doesn’t match":"Said right",`At ${t}: “${h}”`)},last=()=>put(3,"late","Not heard yet","It’s 2:14. There’s still time to say it.");
  const STEP=1150,lay=()=>{w.size();const mid=(q,h)=>[(q.t+q.b)/2-h,(q.t+q.b)/2+h],edge=w.box(box).l-16;HEARD.forEach(([,,i],k)=>{const q=w.box(ol.children[k].querySelector("b")),s=mid(q,13),x=q.r+16,t=600+k*STEP;if(i<0)return w.add(s,s,x,x+(edge-x)*.5,"h"+k,{flat:1,fade:30,dim:.5,gap:4,at:t});const e=mid(w.box(box.children[i].firstChild),13);if(i!=2)return w.add(s,e,x,edge,"h"+k,{flat:1,gap:4,at:t});const half=[(s[0]+e[0])/2,(s[1]+e[1])/2];w.add(s,half,x,x+(edge-x)*.56,"h"+k,{flat:1,lost:1,fade:34,gap:4,at:t});w.add(e,half,edge,edge-(edge-x)*.4,"h"+k,{flat:1,lost:1,fade:34,gap:4,at:t+200})});const p=mid(w.box(box.children[3].firstChild),13);w.add(p,p,edge,edge-110,"wait",{flat:1,fade:24,dim:.55,gap:4,at:600+HEARD.length*STEP})};
  const full=()=>{HEARD.forEach((_,k)=>one(k));last()};full();fonts.then(()=>{lay();w.start(-1e5)});addEventListener("resize",()=>{lay();w.paint()});
  const visit=async()=>{const me=++run;if(calm)return;DANA.forEach((_,i)=>put(i,"wait","Listening"));[...ol.children].forEach(l=>l.classList.remove("on"));lay();w.start(0);for(let k=0;k<HEARD.length;k++){await wait(k?STEP:600);if(me!=run)return;one(k)}await wait(STEP);if(me==run)last()};
  $("playvisit").onclick=visit;look($("weave"),()=>run||visit()); }

/* one press, and it is said. Two ways a line can fail: it came out wrong, or it never came */
{ const ph=$("ph"),pl=$("pl"),tabs=[...$("which").children],OK=["I have a penicillin allergy.","I’m diabetic, so I have to eat first.","I don’t want to have the operation.","Last week I quit the blue pills."];let me=0,mode=0;
  const CASES=["Dana signed that she does not want the surgery. The room heard that she isn’t sure. Try the buttons on her phone.","A skipped line is easy to miss, because nobody in the room knows. Dana’s last line is still “Not heard yet”, so she lets her phone say it."];
  const screen=s=>{ph.className="phone "+s},row=(i,c,t,h="")=>{const l=pl.children[i];l.className=h?"now":"";l.innerHTML=`<b>${DANA[i]}</b>${c?`<span class="st ${c}">${t}</span>`:""}${h?`<small>${h}</small>`:""}`};
  pl.innerHTML=DANA.map(()=>"<li></li>").join("");
  const speak=()=>{me++;words($("hsay"),mode?"One more thing.":"Please stop. That’s not what I signed.",DANA[mode?3:2]);screen("on talk");aloud(mode?"ask-1":"stop-2",$("hsay"));$("hback").focus({preventScroll:true})};
  const play=async k=>{const my=++me;mode=k;hush();screen("");tabs.forEach((b,i)=>b.setAttribute("aria-pressed",i==k));$("case").textContent=CASES[k];
    row(0,"said","Said right");row(1,"said","Said right");row(2,k?"said":"wait",k?"Said right":"Not heard yet");row(3,"wait","Not heard yet");
    if(k){const l=pl.children[3],b=document.createElement("button");l.className="now";b.className="btn";b.textContent="Let the phone say it";b.onclick=speak;l.append(b);return}
    await wait(1500);if(my==me)screen("on")};
  // her interpreter says the line too, and then it is right
  const back=async()=>{const my=++me,i=mode?3:2;hush();row(i,"wait","Not heard yet");screen("");tabs[mode].focus({preventScroll:true});await wait(1300);if(my==me)row(i,"said","Said right",`Heard: “${OK[i]}”`)};
  $("hsaynow").onclick=speak;$("hback").onclick=back;$("hright").onclick=()=>{me++;row(2,"said","Said right","You marked it yourself.");screen("");tabs[0].focus({preventScroll:true})};
  tabs.forEach((b,i)=>b.onclick=()=>{play(i);bring($("ph"))});play(0);if(calm)screen("on");else{me++;look(ph,()=>play(0))} }

// on a phone the long lists wait for a press
if (innerWidth <= 600) for (const i of ["limits", "wrongphone"]) $(i).open = false;
// a closed answer opens when a link leads to it
const open=()=>{const d=$(location.hash.slice(1));if(d?.tagName==="DETAILS")d.open=true};addEventListener("hashchange",open);document.querySelectorAll("a[href='#kept'],a[href='#limits']").forEach(a=>a.addEventListener("click",()=>$(a.hash.slice(1)).open=true));open();
// after the visit: the same page the app shows, and the same text its Copy button takes
{ const S=[[DANA[0],"2:05","I have a penicillin allergy."],[DANA[1],"2:09","I’m diabetic, so I have to eat first."],[DANA[2],"2:13","I don’t want to have the operation.","2:12","I am <mark>not sure about</mark> the surgery."],[DANA[3],"2:15","Last week I quit the blue pills."]],bare=x=>x.replace(/<[^>]+>/g,"");
$("sum").innerHTML=S.map(([a,t,h,u,w])=>`<div><dt>${a}</dt><dd>${w?`<span class="was"><time>${u}</time><q>“${w}”</q></span>`:""}<span><time>${t}</time><q>“${h}”</q></span></dd></div>`).join("");
$("copysum").onclick=async()=>{try{await navigator.clipboard.writeText(S.map(([a,t,h,u,w])=>`${a}\nSaid right at ${t}: “${h}”${w?`\nBefore that, at ${u}: “${bare(w)}”`:""}`).join("\n\n"));$("copied").textContent="Copied. Paste it anywhere."}catch{$("copied").textContent="The browser did not allow copying."}}; }
$("copyletter").onclick=async()=>{try{await navigator.clipboard.writeText($("letter").textContent);$("lettersaid").textContent="Copied. Paste it into a message."}catch{$("lettersaid").textContent="The browser did not allow copying."}};

/* the test: every line is a thread, from what we did to it to what the phone made of it. From results/path/*-visits-after.json */
{ const say = { 2: ["no", "lit up"], 1: ["yes", "marked it right"], 0: ["", "wasn’t sure"] }, curly = (x) => x.replace(/'/g, "’"), n = (w, s) => CHECKS.filter((c) => c.w === w && c.s === s).length; let at = CHECKS.findIndex((c) => c.id === "w05");
  const TEN = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, ninety: 90 }, plain = (s) => (s.toLowerCase().replace(/[’']/g, "").match(/[a-z0-9]+/g) || []).map((w) => TEN[w] ?? w).join(" ");
  const host=$("threads"),NS="http://www.w3.org/2000/svg";let threads=[];
  const zone={2:[0,.44],0:[.472,.528],1:[.56,1]},rank=c=>c.w?(c.s===0?1:0):{2:0,0:1,1:2}[c.s],sets=[1,0].map(w=>CHECKS.map((c,i)=>i).filter(i=>CHECKS[i].w===w).sort((a,b)=>rank(CHECKS[a])-rank(CHECKS[b])||a-b)),ends=Object.fromEntries([2,0,1].map(s=>[s,sets.flat().filter(i=>CHECKS[i].s===s)]));
  const spread=([a,b],k,n)=>a+(b-a)*((k+.5)/n),at01=(t,u)=>t.x0+(t.x1-t.x0)*u*u*(3-2*u);
  const build=()=>{const W=host.offsetWidth,H=host.offsetHeight,svg=document.createElementNS(NS,"svg");svg.setAttribute("viewBox",`0 0 ${W} ${H}`);threads=[];sets.forEach((set,side)=>set.forEach((i,k)=>{const c=CHECKS[i],e=ends[c.s],t={i,x0:W*spread(side?[.54,1]:[0,.46],k,set.length),x1:W*spread(zone[c.s],e.indexOf(i),e.length)};let d=`M${t.x0.toFixed(1)} 0`;for(let q=1;q<=24;q++)d+=`L${at01(t,q/24).toFixed(1)} ${((H-6)*q/24).toFixed(1)}`;const p=t.p=document.createElementNS(NS,"path"),o=t.o=document.createElementNS(NS,"circle");p.setAttribute("d",d);p.setAttribute("pathLength",1);o.setAttribute("cx",t.x1);o.setAttribute("cy",H-5);o.setAttribute("r",W<700?1.6:2.6);if(c.w){p.classList.add("w");o.classList.add("w")}p.style.transitionDelay=`0s,0s,${k*9}ms`;svg.append(p,o);threads.push(t)}));host.replaceChildren(svg);mark()};
  const mark=()=>threads.forEach(t=>{const on=t.i===at;t.p.classList.toggle("sel",on);t.o.setAttribute("r",(host.offsetWidth<700?1.6:2.6)*(on?2:1));if(on)t.p.parentNode.append(t.p,t.o)});
  $("sumlit").textContent=`${n(1,2)} wrong lines. And ${n(0,2)} right ones, by mistake.`;$("sumlate").textContent=`${n(1,0)} wrong lines, ${n(0,0)} right one.`;$("sumsaid").textContent=`${n(0,1)} right lines. Not one wrong line.`;
  const show=i=>{at=i;const c=CHECKS[at],[k,t]=say[c.s];$("pa").textContent=curly(c.a);$("pv").textContent=curly(c.v);$("pb").textContent=curly(c.h);const same=plain(c.v)===plain(c.h);$("pt").textContent=same?`The phone heard the same, and ${t}`:`The phone heard this instead, and ${t}`;$("pc").className="cc "+k;host.classList.add("has");mark()};
  const near=e=>{const r=host.getBoundingClientRect(),u=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height)),x=(e.clientX-r.left)*host.offsetWidth/r.width;return threads.reduce((b,t)=>{const d=Math.abs(at01(t,u)-x);return d<b[0]?[d,t.i]:b},[1e9,at])[1]};
  host.onpointermove=e=>{if(e.pointerType==="mouse"){const i=near(e);if(i!==at)show(i)}};host.onclick=e=>show(near(e));
  const order=sets.flat();$("pnext").onclick=()=>{$("pc").setAttribute("role","status");show(order[(order.indexOf(at)+1)%order.length])};
  build();show(at);let wide=host.offsetWidth;addEventListener("resize",()=>{if(host.offsetWidth!==wide){wide=host.offsetWidth;build()}});if(calm)host.classList.add("in");else look(host,()=>host.classList.add("in"),.3); }

// one sentence on its way through the check, from results/path/room-*.json
const NAMES = { right: "It was right", said: "Said right", no: "Doesn’t match", late: "Not heard yet" }, col = (p) => `<div class="col"><div class="cc" data-v="${p.v}"><small>${p.by}</small><span>${p.part}</span></div><div class="card"><div><small>${p.over}</small><b>${p.line}</b></div><p>${p.found}</p><em class="st ${{ right: "said", no: "no", said: "said" }[p.v] || "late"}">${NAMES[p.v]}</em></div></div>`;
async function follow(k, still) { const x = FLOW[k], box = $("mcards"), me = box.run = (box.run || 0) + 1; [...$("fpick").children].forEach((b, i) => b.setAttribute("aria-pressed", i === k)); box.innerHTML = x.cards.map(col).join(""); $("mend").textContent = x.end; const answer = (e) => { e.classList.remove("off"); const c = e.firstChild; c.classList.add({ said: "yes", right: "yes", no: "no" }[c.dataset.v] || "plain"); }, c = [...box.children]; if (still || calm) return c.forEach(answer); c.forEach((e) => e.classList.add("off")); await wait(700); for (const e of c) { await wait(500); if (me !== box.run) return; answer(e); } }
$("fpick").innerHTML = FLOW.map((x) => `<button>${x.name}</button>`).join(""); [...$("fpick").children].forEach((b, i) => b.onclick = () => follow(i)); follow(0, true);
