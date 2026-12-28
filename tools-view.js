const EX=[["1 සිට 10 දක්වා එකතුව ලබාගන්න","Find the sum of 1 to 10","print(sum(range(1, 11)))"],
["අංකයක් ඉරට්ටේද ඔත්තේද කියන්න","Check whether a number is even or odd","x = int(input())\nif x % 2 == 0:\n    print('even')\nelse:\n    print('odd')"],
["max() නැතිව විශාලතම අගය සොයන්න","Find the largest value without max()","a = [4, 9, 2]\nm = a[0]\nfor v in a:\n    if v > m:\n        m = v\nprint(m)"],
["Factorial ශ්‍රිතයක් ලියන්න","Write a factorial function","def fact(n):\n    r = 1\n    for i in range(2, n + 1):\n        r *= i\n    return r"]];
const G={AND:[(a,b)=>a&b,'A · B'],OR:[(a,b)=>a|b,'A + B'],NOT:[a=>1-a,"A'"],NAND:[(a,b)=>1-(a&b),"(A · B)'"],NOR:[(a,b)=>1-(a|b),"(A + B)'"],XOR:[(a,b)=>a^b,'A ⊕ B'],XNOR:[(a,b)=>1-(a^b),"(A ⊕ B)'"]};
let num='13',base=10,gate='AND',en=false;
const L=(si,e)=>en?e:si;
function results(){
  const s=num.trim().toUpperCase(),ok=s&&s.length<=32&&[...s].every(c=>{const v='0123456789ABCDEF'.indexOf(c);return v>=0&&v<base;});
  if(!ok)return `<p class="text-red small">${L('වලංගු අංකයක් ඇතුළත් කරන්න','Enter a valid number')}</p>`;
  const v=parseInt(s,base);
  return `<div class="grid-4">${[[2,'Binary'],[8,'Octal'],[10,'Decimal'],[16,'Hex']].map(([r,n])=>`<div class="answer-note"><div class="tiny muted">${n}</div><strong class="mono" style="font-size:1.2rem;word-break:break-all">${v.toString(r).toUpperCase()}</strong></div>`).join('')}</div>`;
}
function truth(){
  const [f,expr]=G[gate],one=gate==='NOT',rows=one?[[0],[1]]:[[0,0],[0,1],[1,0],[1,1]];
  return `<p class="mono text-cyan">Y = ${expr}</p><div class="table-wrap"><table style="min-width:0"><thead><tr><th>A</th>${one?'':'<th>B</th>'}<th>Y</th></tr></thead><tbody>${rows.map(r=>{const y=f(...r);return `<tr>${r.map(x=>`<td>${x}</td>`).join('')}<td><span class="badge ${y?'badge-green':'badge-muted'}">${y}</span></td></tr>`;}).join('')}</tbody></table></div>`;
}
export function toolsView(ctx){
  en=ctx.d.settings.language==='en';
  return `<div class="stack"><div class="section-head"><div><h1>🛠 ${L('ICT මෙවලම්','ICT Tools')}</h1><p>${L('අංක පරිවර්තනය, logic gates සහ Python අභ්‍යාස','Number conversion, logic gates and Python practice')}</p></div></div>
  <div class="grid-2" style="align-items:start"><section class="card"><h3>${L('අංක පරිවර්තකය','Number converter')}</h3><div class="form-grid" style="margin-bottom:14px"><input data-tool="num" value="${num.replace(/[^0-9a-fA-F]/g,'')}" aria-label="${L('අංකය','Number')}"><select data-tool="base" aria-label="Base">${[[10,'Decimal (10)'],[2,'Binary (2)'],[8,'Octal (8)'],[16,'Hex (16)']].map(([v,n])=>`<option value="${v}" ${v===base?'selected':''}>${n}</option>`).join('')}</select></div><div id="tool-num">${results()}</div></section>
  <section class="card"><h3>${L('Logic gate සත්‍යතා වගුව','Logic gate truth table')}</h3><select data-tool="gate" aria-label="Gate" style="margin-bottom:12px">${Object.keys(G).map(k=>`<option ${k===gate?'selected':''}>${k}</option>`).join('')}</select><div id="tool-gate">${truth()}</div></section></div>
  <section class="card"><h3>${L('Python අභ්‍යාස','Python exercises')}</h3><p class="small muted">${L('මුලින් ඔබම ලියා, පසුව පිළිතුර බලන්න.','Write your own first, then check the answer.')}</p>${EX.map(([si,e,c],i)=>`<details class="review-item"><summary style="cursor:pointer"><strong>${i+1}. ${L(si,e)}</strong></summary><pre class="code-block">${c}</pre></details>`).join('')}</section></div>`;
}
function change(e){
  const k=e.target.dataset?.tool;if(!k)return;
  if(k==='num')num=e.target.value; if(k==='base')base=Number(e.target.value); if(k==='gate')gate=e.target.value;
  const box=document.getElementById(k==='gate'?'tool-gate':'tool-num');if(box)box.innerHTML=k==='gate'?truth():results();
}
document.addEventListener('input',change);document.addEventListener('change',change);
