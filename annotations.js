(() => {
  'use strict';
  const KEY='ae33-annotations-v1', root=document.getElementById('lesson');
  const colors={yellow:'#ffec94',green:'#c3eab7',pink:'#ffd0e0'};
  let notes={}, selection=null, editing=null, timer;
  try { notes=JSON.parse(localStorage.getItem(KEY)||'{}')||{}; } catch {}
  const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
  const btn=(txt,fn,cls='')=>{const b=el('button',cls,txt);b.type='button';b.addEventListener('click',fn);return b};
  const status=el('p','ae-ann-status');
  status.setAttribute('role','status');
  const bar=el('div','ae-ann-selection');bar.hidden=true;
  bar.dataset.annUi='1';
  bar.append(el('span','','선택한 본문'),btn('형광펜 · 주석',()=>{if(selection)openEditor(selection)}),btn('닫기',()=>clearSelection()));
  bar.addEventListener('pointerdown',e=>{if(e.target.closest('button'))e.preventDefault()});
  document.body.append(bar);
  const dialog=el('dialog','ae-ann-dialog');dialog.dataset.annUi='1';
  const title=el('h3','','나만의 주석'), quote=el('blockquote','ae-ann-quote');
  const label=el('label','','메모 또는 추가 예문'), area=el('textarea');
  area.placeholder='뉘앙스, 보충 설명, 추가 예문 등을 적어 보세요.';
  label.append(area);
  const palette=el('div','ae-ann-palette');
  let color='yellow';
  for(const [k,v] of Object.entries(colors)){
    const b=btn({yellow:'노랑',green:'초록',pink:'분홍'}[k],()=>setColor(k));
    b.dataset.color=k;b.style.background=v;palette.append(b);
  }
  const none=btn('색상 없음',()=>setColor('none'));none.dataset.color='none';palette.append(none);
  const actions=el('div','ae-ann-actions');
  const remove=btn('삭제',()=>{if(editing?.id&&confirm('이 주석을 삭제할까요?')){const old=notes[editing.id];notes[editing.id]={...old,deleted:true,updated:Date.now()};if(!persist()){notes[editing.id]=old;return}dialog.close();render()}},'ae-ann-delete');
  actions.append(btn('취소',()=>dialog.close()),remove,btn('저장',()=>saveEditor(),'primary'));
  dialog.append(title,quote,palette,label,status,actions);document.body.append(dialog);
  dialog.addEventListener('close',()=>{editing=null;clearSelection()});
  const excluded='[data-ann-ui],button,input,textarea,select,svg,script,style,.feedback';
  function sections(){return [...root.querySelectorAll(':scope > section')]}
  function sectionKey(s){return (s.querySelector('h2')?.textContent||'본문').trim()}
  function nodes(s){const w=document.createTreeWalker(s,NodeFilter.SHOW_TEXT,{acceptNode(n){return n.parentElement?.closest(excluded)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT}});const a=[];for(let n=w.nextNode();n;n=w.nextNode())a.push(n);return a}
  function read(s){return nodes(s).map(n=>n.data).join('')}
  function locate(s,n){const t=read(s),q=n.quote;if(!q)return null;if(t.slice(n.start,n.start+q.length)===q)return n.start;
    const hits=[];for(let i=t.indexOf(q);i>=0;i=t.indexOf(q,i+Math.max(1,q.length)))hits.push(i);
    if(hits.length===1)return hits[0];
    if(!hits.length)return null;
    const scored=hits.map(i=>({i,score:(n.before&&t.slice(Math.max(0,i-n.before.length),i)===n.before?1:0)+(n.after&&t.slice(i+q.length,i+q.length+n.after.length)===n.after?1:0)})).sort((a,b)=>b.score-a.score);
    return scored[0].score>0&&scored[0].score>scored[1].score?scored[0].i:null;
  }
  function currentSelection(){
    const sel=getSelection();if(!sel||sel.isCollapsed||!sel.rangeCount)return null;
    const r=sel.getRangeAt(0), start=r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement,end=r.endContainer.nodeType===1?r.endContainer:r.endContainer.parentElement;
    const s=start.closest('#lesson > section');if(!s||s!==end.closest('#lesson > section')||start.closest(excluded)||end.closest(excluded))return null;
    const all=nodes(s);let pos=0,lo=null,hi=null;
    for(const n of all){if(r.intersectsNode(n)){const a=n===r.startContainer?r.startOffset:0,b=n===r.endContainer?r.endOffset:n.data.length;if(b>a){if(lo===null)lo=pos+a;hi=pos+b}}pos+=n.data.length}
    const t=all.map(n=>n.data).join('');if(lo===null||hi===null)return null;while(lo<hi&&/\s/.test(t[lo]))lo++;while(hi>lo&&/\s/.test(t[hi-1]))hi--;if(hi<=lo||hi-lo>1200)return null;
    return {day:current,section:sectionKey(s),quote:t.slice(lo,hi),start:lo,before:t.slice(Math.max(0,lo-40),lo),after:t.slice(hi,hi+40),color:'yellow',text:''};
  }
  function clearSelection(){selection=null;bar.hidden=true;getSelection()?.removeAllRanges()}
  function track(){if(dialog.open)return;const n=currentSelection();if(n){selection=n;bar.hidden=false}else{bar.hidden=true;selection=null}}
  document.addEventListener('selectionchange',()=>{clearTimeout(timer);timer=setTimeout(track,140)});
  root.addEventListener('pointerup',()=>{setTimeout(track,160)});
  function setColor(k){color=k;for(const b of palette.children){b.setAttribute('aria-pressed',String(b.dataset.color===k))}}
  function openEditor(n){
    editing={...n};title.textContent=n.id?'주석 편집':n.quote?'형광펜 · 주석 추가':'나만의 메모 추가';
    quote.hidden=!n.quote;quote.textContent=n.quote||'';palette.hidden=!n.quote;setColor(n.color||'none');
    area.value=n.text||'';remove.hidden=!n.id;status.textContent='';bar.hidden=true;dialog.showModal();
    if(!n.quote)area.focus();
  }
  function persist(){
    try{localStorage.setItem(KEY,JSON.stringify(notes));return true}catch{alert('저장 공간이 부족하거나 사용할 수 없습니다. 메모를 복사해 보관해 주세요.');return false}
  }
  function saveEditor(){
    if(!editing)return;const text=area.value.trim();if(!text&&(!editing.quote||color==='none')){status.textContent='메모를 입력하거나 형광펜 색을 선택해 주세요.';return}
    const id=editing.id||(crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join(''));const prev=notes[id];notes[id]={...editing,id,text,color:editing.quote?color:'none',updated:Date.now(),deleted:false};
    if(!persist()){if(prev)notes[id]=prev;else delete notes[id];return}dialog.close();render();
  }
  function paint(s,n,start){
    if(n.color==='none'&&!n.text)return;
    let pos=0,end=start+n.quote.length;
    for(const node of nodes(s)){const stop=pos+node.data.length,a=Math.max(0,start-pos),b=Math.min(node.data.length,end-pos);if(a<b){let target=node;if(a)target=node.splitText(a);if(b-a<target.length)target.splitText(b-a);const m=el('mark','ae-ann-mark');m.dataset.annId=n.id;m.style.background=colors[n.color]||'transparent';if(n.text)m.classList.add('ae-ann-mark-note');m.title=n.text?'주석 편집':'형광펜 편집';target.replaceWith(m);m.append(target)}pos=stop}
  }
  function render(){
    for(const m of root.querySelectorAll('mark[data-ann-id]'))m.replaceWith(...m.childNodes);
    for(const u of root.querySelectorAll('[data-ann-ui]'))u.remove();
    root.normalize();
    for(const s of sections()){
      const key=sectionKey(s), list=Object.values(notes).filter(n=>!n.deleted&&n.day===current&&n.section===key).sort((a,b)=>a.updated-b.updated);
      for(const n of list){if(n.quote){const p=locate(s,n);if(p!==null)paint(s,n,p)}}
      const tools=el('div','ae-ann-tools');tools.dataset.annUi='1';
      tools.append(btn('+ 메모 추가',()=>openEditor({day:current,section:key,text:'',color:'none'})),el('small','','본문을 선택하면 형광펜·주석을 추가할 수 있습니다.'));
      s.querySelector('h2')?.after(tools);
      const fallback=el('div','ae-ann-notes');fallback.dataset.annUi='1';
      function cardFor(n,unplaced=false){
        const card=el('div','ae-ann-inline');card.dataset.annUi='1';
        card.style.setProperty('--ann-color',colors[n.color]||'#d8c99d');
        const top=el('div','ae-ann-inline-top');
        top.append(el('small','','나의 메모'),btn('편집',()=>openEditor(n)));
        card.append(top);
        if(unplaced&&n.quote){
          card.append(el('div','ae-ann-ref',n.quote));
          card.append(el('small','','본문에서 표시 위치를 찾지 못했습니다.'));
        }
        if(n.text)card.append(el('div','ae-ann-text',n.text));
        return card;
      }
      for(const n of list){
        const marks=[...s.querySelectorAll('mark[data-ann-id]')].filter(m=>m.dataset.annId===n.id);
        if(!String(n.text||'').trim())continue;
        if(!n.quote||!marks.length){fallback.append(cardFor(n,!!n.quote));continue}
        const marker=marks[marks.length-1], card=cardFor(n);
        // Keep a note inside a table cell, and outside interactive labels or
        // collapsible answers. Divs also keep the note within nuance cards.
        const details=marker.closest('details'), option=marker.closest('label'),
          cell=marker.closest('td,th'), block=marker.closest('p,h2,h3,h4,li,blockquote,div');
        if(details||option){
          let anchor=details||option;
          while(anchor.nextElementSibling?.classList.contains('ae-ann-inline'))anchor=anchor.nextElementSibling;
          anchor.after(card);
        }else if(cell){cell.append(card)}
        else if(block&&block!==s&&s.contains(block)){
          if(block.tagName==='DIV'){block.append(card)}
          else{let anchor=block;
            while(anchor.nextElementSibling?.classList.contains('ae-ann-inline'))anchor=anchor.nextElementSibling;
            anchor.after(card)}
        }else{fallback.append(card)}
      }
      if(fallback.childElementCount){
        fallback.prepend(el('h3','','나의 메모'));
        tools.after(fallback);
      }
    }
  }
  root.addEventListener('click',e=>{const m=e.target.closest('mark[data-ann-id]');if(m&&getSelection()?.isCollapsed&&notes[m.dataset.annId])openEditor(notes[m.dataset.annId])});
  const previous=show;show=function(n){clearSelection();previous(n);render()};
  render();
})();
