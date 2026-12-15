// ============================================================
//  VISTA Cuerpo — peso, composición y medidas con su evidencia.
//  Peso y cintura se guardan en Mi Salud (fuente de verdad).
// ============================================================
(() => {
  const { el, esc, num, fmtDate, sheet, field, toast, ask } = UI;
  const metric = (titulo, valor, cls, detalle) => `<div class="metric ${cls?.nivel||''}"><span>${esc(titulo)}</span><b>${valor}</b><small>${esc(cls?.label||detalle||'')}</small></div>`;

  App.weightSheet = () => {
    const last=App.ctx().lastWeight;
    const n=el('div',null,`<div class="grid2">${field('Peso (kg)',`<input id="w" type="number" inputmode="decimal" step="0.1" placeholder="${last||''}">`)}${field('Fecha',`<input id="d" type="date" value="${Logic.todayISO()}">`)}</div>
      ${field('Toma',`<select id="c"><option value="ayunas">En ayunas</option><option value="otro">Después de comer</option></select>`)}
      <p class="help">Solo en ayunas la tendencia es comparable. Se guarda en Mi Salud.</p><button class="btn btn-primary wide">Guardar</button>`), s=sheet('Registrar peso',n);
    n.querySelector('button').onclick=()=>{ const v=+n.querySelector('#w').value; if(v<20||v>400) return toast('Revisa el peso'); s.close(); App.addWeight({ fecha:n.querySelector('#d').value, valor:v, condicion:n.querySelector('#c').value }); };
  };
  App.measureSheet = () => {
    const n=el('div',null,`<div class="grid2">${field('Medida',`<select id="t">${Logic.MEASURE_DEFS.map(([k,l])=>`<option value="${k}" ${k==='cintura'?'selected':''}>${l}</option>`).join('')}</select>`)}${field('Centímetros',`<input id="v" type="number" inputmode="decimal" step="0.1">`)}</div>
      ${field('Fecha',`<input id="d" type="date" value="${Logic.todayISO()}">`)}<p class="help">Cintura: a medio camino entre la última costilla y la cresta ilíaca, al final de una espiración.</p><button class="btn btn-primary wide">Guardar</button>`), s=sheet('Registrar medida',n);
    n.querySelector('button').onclick=()=>{ const v=+n.querySelector('#v').value; if(!v) return toast('Indica los centímetros'); s.close(); App.addMeasure({ medida:n.querySelector('#t').value, valor_cm:v, fecha:n.querySelector('#d').value }); };
  };
  function sourcesSheet(){ sheet('De dónde salen estos cálculos',`<dl class="sources">${Evidence.SOURCES.map(([a,b])=>`<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl><p class="help">Son estimaciones para orientar tu progreso, no un diagnóstico.</p>`); }
  function compareSheet(a,b){
    const n=el('div',null,`<div class="cmp"><img src="${a.url}" alt=""><div class="cmp-b"><img src="${b.url}" alt=""></div></div><input type="range" min="0" max="100" value="50" aria-label="Comparar"><p class="help">${fmtDate(a.fecha)} → ${fmtDate(b.fecha)}</p>`);
    n.querySelector('input').oninput=e=>n.querySelector('.cmp-b').style.clipPath=`inset(0 0 0 ${e.target.value}%)`;
    n.querySelector('.cmp-b').style.clipPath='inset(0 0 0 50%)'; sheet('Comparar fotos',n);
  }

  const ZONA_CORTA = { superior:'Superior', pierna:'Pierna' };
  let fotoZona = 'todas';   // filtro de la galería; se conserva mientras la app esté abierta
  // Reclasificar una foto guardada (las anteriores a 2026-12-14 no tienen zona)
  function photoEdit(f){
    const v={ pose:f.pose||'frente', zona:f.zona||null, fecha:f.fecha };
    const chips=(arr,key,cur)=>arr.map(([k,l])=>`<button class="chip ${k===cur?'on':''}" data-${key}="${k}">${l}</button>`).join('');
    const n=el('div',null,`<img class="pv-big" src="${f.url||''}" alt="">
      <div class="chips" id="z">${chips(Logic.PHOTO_ZONES,'z',v.zona)}</div><div class="chips" id="p">${chips(Logic.PHOTO_POSES.map(p=>[p,p]),'p',v.pose)}</div>
      ${field('Fecha',`<input id="d" type="date" value="${v.fecha}" max="${Logic.todayISO()}">`)}
      ${v.zona?'':'<p class="help">Esta foto aún no tiene zona.</p>'}<button class="btn btn-primary wide" id="ok">Guardar</button>`);
    const sel=(id,key)=>n.querySelectorAll(`#${id} .chip`).forEach(b=>b.onclick=()=>{ v[key]=b.dataset[id]; n.querySelectorAll(`#${id} .chip`).forEach(x=>x.classList.toggle('on',x===b)); });
    sel('z','zona'); sel('p','pose');
    n.querySelector('#d').onchange=e=>{ if(e.target.value) v.fecha=e.target.value; };
    const s=sheet('Foto del '+fmtDate(f.fecha),n);
    n.querySelector('#ok').onclick=()=>{ s.close(); if(v.pose!==f.pose||v.zona!==(f.zona||null)||v.fecha!==f.fecha) App.updatePhoto(f.id,{ pose:v.pose, zona:v.zona, fecha:v.fecha }); };
  }

  // Subida de varias fotos: fecha desde el EXIF (o la del archivo) y pose sugerida por orden de captura.
  // Todo se calcula en el teléfono; antes de guardar se puede corregir cada foto con un toque.
  async function photoReview(files){
    const items=await Promise.all(files.map(async f=>{ let ts=null; try{ ts=Logic.exifDate(await f.slice(0,262144).arrayBuffer()); }catch{}
      return { f, ts: ts ?? (f.lastModified || Date.now()), url:URL.createObjectURL(f) }; }));
    const c=App.cache, list=Logic.classifyPhotos(items).map(x=>({ ...items[x.i], fecha:x.fecha, pose:x.pose,
      zona:Logic.dayZone(c.sets||[],c.exercises||[],x.fecha) || (fotoZona!=='todas'?fotoZona:'superior') }));
    const n=el('div',null,`<p class="help">${list.length>1?'Ordenadas por hora de captura. ':''}La zona se sugiere según lo que entrenaste ese día. Toca para corregir.</p>
      ${list.length>1?`<div class="chips pv-all"><span>Todas:</span>${Logic.PHOTO_ZONES.map(([k,l])=>`<button class="chip" data-z="${k}">${l}</button>`).join('')}</div>`:''}
      <div class="pv-list"></div><button class="btn btn-primary wide" id="ok"></button>`);
    n.querySelectorAll('.pv-all .chip').forEach(b=>b.onclick=()=>{ list.forEach(it=>it.zona=b.dataset.z); paint(); });
    const box=n.querySelector('.pv-list'), ok=n.querySelector('#ok');
    const paint=()=>{ box.innerHTML='';
      list.forEach((it,k)=>{ const row=el('div','pv-item',`<img src="${it.url}" alt=""><div class="chips pv-poses">${Logic.PHOTO_POSES.map(p=>`<button class="chip ${p===it.pose?'on':''}" data-p="${p}">${p}</button>`).join('')}</div><div class="chips pv-zonas">${Logic.PHOTO_ZONES.map(([k])=>`<button class="chip ${k===it.zona?'on':''}" data-z="${k}">${ZONA_CORTA[k]}</button>`).join('')}</div><input type="date" value="${it.fecha}" max="${Logic.todayISO()}" aria-label="Fecha"><button class="icon-btn" aria-label="Quitar">✕</button>`);
        row.querySelectorAll('.pv-poses .chip').forEach(b=>b.onclick=()=>{ it.pose=b.dataset.p; row.querySelectorAll('.pv-poses .chip').forEach(x=>x.classList.toggle('on',x===b)); });
        row.querySelectorAll('.pv-zonas .chip').forEach(b=>b.onclick=()=>{ it.zona=b.dataset.z; row.querySelectorAll('.pv-zonas .chip').forEach(x=>x.classList.toggle('on',x===b)); });
        row.querySelector('input').onchange=e=>{ if(e.target.value) it.fecha=e.target.value; };
        row.querySelector('.icon-btn').onclick=()=>{ URL.revokeObjectURL(it.url); list.splice(k,1); paint(); };
        box.appendChild(row); });
      ok.textContent=list.length===1?'Guardar foto':`Guardar ${list.length} fotos`; ok.disabled=!list.length;
      const h=n.closest('.sheet')?.querySelector('h3'); if(h) h.textContent=titulo(); };
    const titulo=()=>list.length>1?`Revisar ${list.length} fotos`:'Revisar foto';
    paint();
    const s=sheet(titulo(),n,{ onClose:()=>list.forEach(it=>URL.revokeObjectURL(it.url)) });
    ok.onclick=()=>{ const sel=list.map(({ f, pose, fecha, zona })=>({ f, pose, fecha, zona })); s.close(); App.addPhotos(sel); };
  }

  Views.cuerpo = () => {
    const c=App.cache, x=App.ctx(), p=x.profile, w=el('div'), peso=x.lastWeight, cm=p.estatura_cm;
    w.appendChild(el('header','page-hd',`<h1>Cuerpo</h1><small>${p.edad?`${p.edad} años · `:''}${cm?`${num(cm)} cm`:'completa tu estatura en Ajustes'}${c.salud?.ok?' · conectado a Mi Salud':''}</small>`));
    const act=el('div','row-btns'); [['⚖️ Peso',App.weightSheet],['📏 Medida',App.measureSheet]].forEach(([t,f])=>{ const b=el('button','btn btn-primary',t); b.onclick=f; act.appendChild(b); }); w.appendChild(act);

    // Peso y tendencia
    const trend=Logic.weeklyTrend(c.weights), avg=Logic.weeklyAvg(Logic.recentWeights(c.weights,14)), meta=p.peso_objetivo_kg, adv=Logic.bodyAdvice(p,c.weights.length?Logic.recentWeights(c.weights,21):[],x.medidas);
    const pc=el('section','card'); pc.innerHTML=`<div class="tiles">${UI.tile(peso?num(peso):'—','kg',x.lastWeightRow?fmtDate(x.lastWeightRow.fecha):'')}${UI.tile(trend!=null?(trend>0?'+':'')+num(trend,2):'—','kg/semana')}${UI.tile(meta?num(Math.abs(peso-meta)):'—','kg a la meta',meta?`meta ${num(meta)}`:'')}</div>
      ${c.weights.length>1?'<div class="chartbox"><canvas id="c-w"></canvas></div>':''}${avg?`<div class="rec"><span class="${adv.clase}">TENDENCIA</span> ${esc(adv.texto)}</div>`:''}`;
    w.appendChild(pc);
    if(c.weights.length>1) setTimeout(()=>{ const k=UI.chartColors(), rows=c.weights.slice(-60), tr=Logic.weightTrendSeries(rows), map=new Map(tr.map(t=>[t.fecha,t.v]));
      const ds=[{ data:rows.map(r=>r.peso_kg), borderColor:'transparent', backgroundColor:k.text, pointRadius:2, showLine:false },{ data:rows.map(r=>map.get(r.fecha)??null), borderColor:k.line, pointRadius:0, tension:.35, borderWidth:3, spanGaps:true }];
      if(meta) ds.push({ data:rows.map(()=>meta), borderColor:k.accent, borderDash:[6,4], pointRadius:0, borderWidth:2 });
      UI.chart(pc.querySelector('#c-w'),{ type:'line', data:{ labels:rows.map(r=>UI.shortDate(r.fecha)), datasets:ds }, options:UI.baseOpts(k) }); },30);

    // Indicadores
    const m=x.medidas, imc=Evidence.bmi(peso,cm), ice=Evidence.whtr(m.cintura,cm), cc=Evidence.whr(m.cintura,m.cadera), fat=x.fat, comp=Evidence.composition(fat?.pct,peso,cm);
    const ic=el('section','card');
    ic.innerHTML=`<div class="card-hd"><h3>Tus indicadores</h3><button class="btn-link" id="src">Ver evidencia</button></div><div class="metrics">
      ${metric('IMC',num(imc),Evidence.bmiClass(imc),'falta peso')}${metric('Cintura / estatura',ice!=null?num(ice,2):'—',Evidence.whtrClass(ice),'falta cintura')}
      ${metric('Cintura',m.cintura?num(m.cintura)+' cm':'—',Evidence.waistClass(m.cintura,p.sexo),'sin registro')}${cc!=null?metric('Cintura / cadera',num(cc,2),Evidence.whrClass(cc,p.sexo)):''}</div>
      ${imc!=null&&!ice?'<p class="help">El IMC solo no basta: registra tu cintura para interpretarlo.</p>':''}
      ${ice!=null&&imc!=null?`<div class="rec">${esc(reading(imc,ice,p.sexo,m.cintura))}</div>`:''}`;
    ic.querySelector('#src').onclick=sourcesSheet; w.appendChild(ic);

    // Composición
    const cp=el('section','card');
    cp.innerHTML=fat?`<h3>Composición estimada</h3><div class="tiles">${UI.tile(num(fat.pct)+' %','grasa')}${UI.tile(comp?num(comp.magra):'—','kg magra')}${UI.tile(comp?.ffmi?num(comp.ffmi):'—','FFMI')}</div>
      <p class="help">Método: ${esc(fat.metodo)}. ${fat.alternativas.length?'Otros: '+esc(fat.alternativas.map(a=>`${a.metodo} ${num(a.pct)} %`).join(' · '))+'. ':''}Sigue la tendencia más que el número exacto.</p>`
      :`<h3>Composición</h3><p class="help">Registra tu cintura para estimar tu % de grasa.</p>`;
    w.appendChild(cp);

    // Medidas
    const latest=Logic.latestMeasures(c.measurements), keys=Logic.MEASURE_DEFS.filter(([k])=>latest[k]);
    if(keys.length){ const mc=el('section','card'); mc.innerHTML=`<h3>Medidas</h3><div class="tiles wrap">${keys.map(([k,l])=>UI.tile(num(latest[k].valor_cm),l)).join('')}</div>
      <select id="m-p" aria-label="Medida">${keys.map(([k,l])=>`<option value="${k}" ${k==='cintura'?'selected':''}>${l}</option>`).join('')}</select><div class="chartbox short"><canvas id="c-m"></canvas></div>`; w.appendChild(mc);
      const draw=()=>{ const d=Logic.measureSeries(c.measurements,mc.querySelector('#m-p').value), k=UI.chartColors(); UI.chart(mc.querySelector('#c-m'),{ type:'line', data:{ labels:d.map(i=>UI.shortDate(i[0])), datasets:[{ data:d.map(i=>i[1]), borderColor:k.line, tension:.3, pointRadius:3 }] }, options:UI.baseOpts(k) }); };
      mc.querySelector('#m-p').onchange=draw; setTimeout(draw,30); }

    // Fotos (tren superior y pierna se filtran y comparan por separado)
    const ph=el('section','card'), photos=c.photos;
    ph.innerHTML=`<div class="card-hd"><h3>📸 Fotos</h3><button class="btn-link hidden" id="cmp">Comparar</button></div>
      <div class="row-btns"><label class="btn btn-ghost">🖼️ Subir fotos<input type="file" id="ph-g" accept="image/*" multiple hidden></label><label class="btn btn-ghost">📷 Cámara<input type="file" id="ph-c" accept="image/*" capture="environment" hidden></label></div>
      <p class="help">Elige varias de una vez: la fecha sale de cada foto, la pose se sugiere por orden (frente, lado, espalda) y la zona según lo que entrenaste ese día.</p>
      ${photos.length?`<div class="chips" id="ph-f">${[['todas','Todas'],...Logic.PHOTO_ZONES].map(([k,l])=>`<button class="chip" data-z="${k}">${l}</button>`).join('')}</div>`:''}
      <div class="photo-grid">${photos.length?'':'<p class="help">Privadas: solo tú puedes verlas.</p>'}</div>`;
    const grid=ph.querySelector('.photo-grid'), cmp=ph.querySelector('#cmp');
    const paintGrid=()=>{ const list=photos.filter(f=>fotoZona==='todas'||f.zona===fotoZona);
      ph.querySelectorAll('#ph-f .chip').forEach(b=>b.classList.toggle('on',b.dataset.z===fotoZona));
      grid.innerHTML=list.length||!photos.length?'':'<p class="help">Aún no hay fotos con esta zona. Toca una foto en «Todas» para clasificarla.</p>';
      list.slice().reverse().slice(0,12).forEach(f=>{ const cell=el('div','photo-cell',`<img src="${f.url||''}" alt="Foto del ${fmtDate(f.fecha)}" loading="lazy"><span>${fmtDate(f.fecha)}${f.zona?' · '+ZONA_CORTA[f.zona]:''}</span><button aria-label="Eliminar">✕</button>`);
        cell.querySelector('img').onclick=()=>photoEdit(f);
        cell.querySelector('button').onclick=()=>ask('¿Eliminar foto?','No se puede deshacer.','Eliminar',()=>App.deletePhoto(f.id,f.path)); grid.appendChild(cell); });
      // Compara la foto más reciente con la más antigua de la misma zona y pose
      const ult=list[list.length-1], pri=ult&&(list.find(f=>f.pose===ult.pose)||list[0]);
      cmp.classList.toggle('hidden',!ult||pri===ult); cmp.onclick=()=>compareSheet(pri,ult); };
    ph.querySelectorAll('#ph-f .chip').forEach(b=>b.onclick=()=>{ fotoZona=b.dataset.z; paintGrid(); });
    paintGrid();
    const pick=e=>{ const fs=[...e.target.files]; e.target.value=''; if(fs.length) photoReview(fs); };
    ph.querySelector('#ph-g').onchange=pick; ph.querySelector('#ph-c').onchange=pick;
    w.appendChild(ph);

    // Historial editable
    const hs=el('details','card hist',`<summary>Historial de peso</summary>`);
    [...c.weights].reverse().slice(0,30).forEach(r=>{ const it=el('div','list-item',`<div class="li-main"><b>${num(r.peso_kg)} kg</b><small>${fmtDate(r.fecha)}${r.condicion==='ayunas'?' · en ayunas':r.condicion==='otro'?' · post comida':''}${r.origen==='historial'?' · historial':''}</small></div><button class="icon-btn" aria-label="Eliminar">✕</button>`);
      it.querySelector('button').onclick=()=>ask('¿Eliminar registro?','También sale de Mi Salud si está guardado allá.','Eliminar',()=>App.deleteWeight(r)); hs.appendChild(it); });
    w.appendChild(hs);
    return w;
  };
  // Lectura conjunta: la Comisión Lancet 2025 pide IMC + una medida de grasa central
  function reading(imc, ice, sexo, cintura){
    const central = ice >= 0.5 || Evidence.waistClass(cintura,sexo)?.nivel==='bad';
    if (imc >= 40) return 'IMC ≥ 40: el exceso de grasa se asume sin otras medidas.';
    if (imc >= 25 && central) return 'El IMC y la cintura coinciden: hay exceso de grasa central. Bajar cintura es el objetivo con más impacto en tu salud.';
    if (imc >= 25) return 'IMC alto con cintura en rango: puede reflejar masa muscular más que grasa.';
    if (central) return 'IMC normal con cintura aumentada: el riesgo central no se ve en el IMC. Sigue la cintura.';
    return 'IMC y cintura en rango saludable.';
  }
})();
